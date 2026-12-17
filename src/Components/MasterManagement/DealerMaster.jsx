import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import RefreshButton from "../RefreshButton";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  DatePicker,
  Card,
  Tag,
  message,
  Space,
  Typography,
  Row,
  Col,
  Upload,
  Divider,
  Tabs,
  Badge,
  Dropdown,
  Image,
  List,
  Progress,
  Statistic,
  Avatar,
  Alert,
  Switch,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  UserOutlined,
  PhoneOutlined,
  MailOutlined,
  UploadOutlined,
  EyeOutlined,
  MoreOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  FileOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FileZipOutlined,
  DashboardOutlined,
  TeamOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  StopOutlined,
} from "@ant-design/icons";
import Highlighter from "react-highlight-words";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import dayjs from "dayjs";
import apiService from "../../services/api";
import { downloadExcelWithLogging } from '../../utils/downloadLogger.js';
import { matchesProductSearch } from '../../utils/productSearch.js';
import { DealerLocationMap, AddressMapPicker } from '../DealerMap';
import { MapPin } from 'lucide-react';

const { Title, Text } = Typography;
const { Option, OptGroup } = Select;

const normalizeReferenceId = (value) => String(value?._id ?? value ?? '');

// Google Maps API Key — use shared loader from maps.config
import { mapsHelpers } from '../../config/maps.config';
const GOOGLE_MAPS_API_KEY = "AIzaSyB_CAWYRZF_IfAUMsPDSRc_BEL-6TTgJFY";

const DealerMaster = () => {
  // Add CSS for Google Places dropdown visibility
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .pac-container {
        z-index: 9999 !important;
        background-color: white !important;
        border: 1px solid #d9d9d9 !important;
        border-radius: 6px !important;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif !important;
      }
      
      .pac-item {
        padding: 8px 12px !important;
        border-bottom: 1px solid #f0f0f0 !important;
        cursor: pointer !important;
        font-size: 14px !important;
      }
      
      .pac-item:hover {
        background-color: #f5f5f5 !important;
      }
      
      .pac-item:last-child {
        border-bottom: none !important;
      }
      
      .pac-item-query {
        font-weight: 500 !important;
        color: #262626 !important;
      }
      
      .pac-matched {
        font-weight: 600 !important;
        color: #1890ff !important;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const [dealers, setDealers] = useState([]);
  const [filteredDealers, setFilteredDealers] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [currentDealer, setCurrentDealer] = useState(null);
  const [searchText, setSearchText] = useState("");
  const searchInputRef = useRef(null);
  const [form] = Form.useForm();

  useTallyShortcuts({
    onNew: () => {
      if (!isModalVisible) {
        handleAddDealer();
      }
    },
    onSave: () => {
      if (!isModalVisible || isViewMode) return false;
      handleSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select?.();
    },
    onRefresh: () => {
      fetchDealers();
    },
    onEscape: () => {
      if (showAddDiscountModal) setShowAddDiscountModal(false);
      else if (documentPreviewVisible) setDocumentPreviewVisible(false);
      else if (isModalVisible) setIsModalVisible(false);
    },
  });
  const [loading, setLoading] = useState(false);
  const [dealerLoadError, setDealerLoadError] = useState(null);
  const [isViewMode, setIsViewMode] = useState(false);
  const [activeFilter, setActiveFilter] = useState(false);
  const [documentPreviewVisible, setDocumentPreviewVisible] = useState(false);
  const [currentDocument, setCurrentDocument] = useState(null);
  const [activeTab, setActiveTab] = useState("dealers");
  const [filters, setFilters] = useState({
    status: null,
    region: null,
    dealerCategory: null,
  });
  const [uploadedDocuments, setUploadedDocuments] = useState({
    panDocument: [],
    aadharDocument: [],
    gstDocument: [],
    documents: [],
  });
  const searchInput = useRef(null);
  const currentDealerRef = useRef(null);
  const permissionOptionsRef = useRef(null);
  const permissionOptionsPromiseRef = useRef(null);
  const discountProductsPromiseRef = useRef(null);
  const detailRequestIdRef = useRef(0);
  const originalDealerCategoryIdsRef = useRef([]);

  useEffect(() => {
    currentDealerRef.current = currentDealer;
  }, [currentDealer]);

  // Search states for dropdowns
  const [dealerCategorySearch, setDealerCategorySearch] = useState('');
  const [dealerTypeSearch, setDealerTypeSearch] = useState('');
  const [regionSearch, setRegionSearch] = useState('');
  const [routeSearch, setRouteSearch] = useState('');
  const [salesExecutiveSearch, setSalesExecutiveSearch] = useState('');
  
  // Dropdown visibility states
  const [showDealerCategoryDropdown, setShowDealerCategoryDropdown] = useState(false);
  const [showDealerTypeDropdown, setShowDealerTypeDropdown] = useState(false);
  const [showRegionDropdown, setShowRegionDropdown] = useState(false);
  const [showRouteDropdown, setShowRouteDropdown] = useState(false);
  const [showSalesExecutiveDropdown, setShowSalesExecutiveDropdown] = useState(false);

  // Dynamic data from APIs
  const [dealerCategories, setDealerCategories] = useState([]);
  const [dealerTypes, setDealerTypes] = useState([]);
  const [regions, setRegions] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);

  // Product Hierarchy Selection States
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState([]);
  const [selectedExtended, setSelectedExtended] = useState([]);

  // Available options (filtered by parent selection)
  const [availableBrands, setAvailableBrands] = useState([]);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [availableSubcategories, setAvailableSubcategories] = useState([]);
  const [availableExtended, setAvailableExtended] = useState([]);

  // Loading states for hierarchy
  const [loadingBrands, setLoadingBrands] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingSubcategories, setLoadingSubcategories] = useState(false);
  const [loadingExtended, setLoadingExtended] = useState(false);
  const [formActiveTab, setFormActiveTab] = useState("1");

  // Google Places states
  const [googleMapsLoaded, setGoogleMapsLoaded] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [googlePlacesInputValue, setGooglePlacesInputValue] = useState('');
  const [isAutocompleteInitialized, setIsAutocompleteInitialized] = useState(false);
  const autocompleteRef = useRef(null);
  const mapRef = useRef(null);
  const googlePlacesInputRef = useRef(null);
  const autocompleteInstanceRef = useRef(null);

  // Manual autocomplete states
  const [manualPredictions, setManualPredictions] = useState([]);
  const [showManualDropdown, setShowManualDropdown] = useState(false);
  const [isLoadingPredictions, setIsLoadingPredictions] = useState(false);
  const autocompleteServiceRef = useRef(null);
  const placesServiceRef = useRef(null);

  // Extra Discounts states
  const [extraDiscounts, setExtraDiscounts] = useState([]);
  const [showAddDiscountModal, setShowAddDiscountModal] = useState(false);
  const [discountTargetType, setDiscountTargetType] = useState('');
  const [discountTargetId, setDiscountTargetId] = useState('');
  const [discountTargetName, setDiscountTargetName] = useState('');

  // Map modal states
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [selectedDealerForMap, setSelectedDealerForMap] = useState(null);
  
  // Address map picker state
  const [addressMapPickerVisible, setAddressMapPickerVisible] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState('');
  const [discountDescription, setDiscountDescription] = useState('');
  
  // Available options for discount targets (filtered to prevent hierarchy conflicts)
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
  
  // Dropdown visibility states for discounts
  const [showDiscountBrandDropdown, setShowDiscountBrandDropdown] = useState(false);
  const [showDiscountCategoryDropdown, setShowDiscountCategoryDropdown] = useState(false);
  const [showDiscountSubcategoryDropdown, setShowDiscountSubcategoryDropdown] = useState(false);
  const [showDiscountExtendedDropdown, setShowDiscountExtendedDropdown] = useState(false);
  const [showDiscountProductDropdown, setShowDiscountProductDropdown] = useState(false);

  // Robust Google Places implementation — DISABLED (using manual AutocompleteService instead)
  // The handleManualSearch function handles address search via AutocompleteService
  useEffect(() => {
    if (!isModalVisible || !googleMapsLoaded) return;
    // Initialize services if not already done
    if (!autocompleteServiceRef.current && window.google?.maps?.places) {
      autocompleteServiceRef.current = new window.google.maps.places.AutocompleteService();
      const dummyDiv = document.createElement('div');
      placesServiceRef.current = new window.google.maps.places.PlacesService(dummyDiv);
    }
  }, [isModalVisible, googleMapsLoaded]);

  // Load Google Maps via shared loader (prevents duplicate script tags)
  const loadGoogleMaps = useCallback(() => {
    mapsHelpers.loadGoogleMapsScript()
      .then(() => {
        setGoogleMapsLoaded(true);
        if (window.google?.maps?.places?.AutocompleteService) {
          autocompleteServiceRef.current = new window.google.maps.places.AutocompleteService();
        }
        if (window.google?.maps?.places?.PlacesService) {
          const dummyDiv = document.createElement('div');
          placesServiceRef.current = new window.google.maps.places.PlacesService(dummyDiv);
        }
      })
      .catch((err) => console.error('Failed to load Google Maps:', err));
  }, []);

  // Manual autocomplete functions
  const searchDebounceRef = useRef(null);

  const handleManualSearch = useCallback(async (inputValue) => {
    if (!inputValue || inputValue.length < 2) {
      setManualPredictions([]);
      setShowManualDropdown(false);
      return;
    }

    if (!autocompleteServiceRef.current) {
      return;
    }

    // Debounce: wait 300ms after user stops typing
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setIsLoadingPredictions(true);
      autocompleteServiceRef.current.getPlacePredictions({
        input: inputValue,
        componentRestrictions: { country: 'IN' },
        types: ['geocode']
      }, (predictions, status) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
          setManualPredictions(predictions);
          setShowManualDropdown(true);
        } else {
          setManualPredictions([]);
          setShowManualDropdown(false);
        }
        setIsLoadingPredictions(false);
      });
    }, 300);
  }, []);

  const handleManualPlaceSelect = useCallback(async (prediction) => {
    if (!placesServiceRef.current) {
      console.warn('⚠️ PlacesService not initialized');
      return;
    }

    console.log('🎯 Selected prediction:', prediction);
    
    try {
      placesServiceRef.current.getDetails({
        placeId: prediction.place_id,
        fields: ['place_id', 'formatted_address', 'geometry', 'address_components', 'name']
      }, (place, status) => {
        console.log('📍 Place details status:', status);
        console.log('📍 Place details:', place);
        
        if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
          // Extract address components
          const addressComponents = {};
          place.address_components?.forEach(component => {
            const types = component.types;
            if (types.includes('street_number')) {
              addressComponents.streetNumber = component.long_name;
            } else if (types.includes('route')) {
              addressComponents.street = component.long_name;
            } else if (types.includes('locality')) {
              addressComponents.city = component.long_name;
            } else if (types.includes('administrative_area_level_1')) {
              addressComponents.state = component.long_name;
            } else if (types.includes('country')) {
              addressComponents.country = component.long_name;
            } else if (types.includes('postal_code')) {
              addressComponents.postalCode = component.long_name;
            }
          });

          const street = [
            addressComponents.streetNumber,
            addressComponents.street
          ].filter(Boolean).join(' ');

          const locationData = {
            formattedAddress: place.formatted_address,
            coordinates: {
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng()
            },
            placeId: place.place_id,
            addressComponents: {
              street: street || '',
              city: addressComponents.city || '',
              state: addressComponents.state || '',
              country: addressComponents.country || '',
              postalCode: addressComponents.postalCode || ''
            }
          };

          console.log('✅ Manual location data extracted:', locationData);
          
          setSelectedLocation(locationData);
          setGooglePlacesInputValue(place.formatted_address);
          form.setFieldValue('address', place.formatted_address);
          
          // Hide dropdown
          setShowManualDropdown(false);
          setManualPredictions([]);
        } else {
          console.error('❌ Failed to get place details:', status);
        }
      });
    } catch (error) {
      console.error('❌ Error getting place details:', error);
    }
  }, [form]);

  // Fetch dynamic data from APIs
  const fetchDropdownData = async () => {
    try {
      const [
        dealerCategoriesRes,
        dealerTypesRes,
        regionsRes,
        routesRes,
        usersRes,
      ] = await Promise.all([
        apiService.getDealerCategories({ limit: 1000 }),
        apiService.getDealerTypes({ limit: 1000 }),
        apiService.getRegions({ limit: 1000 }),
        apiService.getRoutes({ limit: 1000 }),
        apiService.getUsers({ role: "sales_executive", limit: 1000 }),
      ]);

      if (dealerCategoriesRes.success || dealerCategoriesRes.dealerCategories) {
        setDealerCategories(
          dealerCategoriesRes.dealerCategories || dealerCategoriesRes.data || []
        );
      }

      if (dealerTypesRes.success || dealerTypesRes.dealerTypes) {
        setDealerTypes(dealerTypesRes.dealerTypes || dealerTypesRes.data || []);
      }

      if (regionsRes.success || regionsRes.regions) {
        setRegions(regionsRes.regions || regionsRes.data || []);
      }

      if (routesRes.success || routesRes.routes) {
        setRoutes(routesRes.routes || routesRes.data || []);
      }

      if (usersRes.success || usersRes.users) {
        setSalesExecutives(usersRes.users || usersRes.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch dropdown data:", error);
      // Set fallback data if API fails - Generic dealer types
      setDealerTypes([
        { _id: "Wholesale", name: "Wholesale" },
        { _id: "Retail", name: "Retail" },
        { _id: "Distributor", name: "Distributor" },
      ]);
    }
  };

  const getPermissionOptions = async () => {
    if (permissionOptionsRef.current) {
      return permissionOptionsRef.current;
    }

    if (!permissionOptionsPromiseRef.current) {
      permissionOptionsPromiseRef.current = apiService.getDealerPermissionOptions()
        .then((response) => {
          if (!response.success || !response.options) {
            throw new Error(response.message || 'Failed to load dealer permission options');
          }

          const brands = response.options.brands || [];
          const brandNames = new Map(brands.map((brand) => [normalizeReferenceId(brand._id), brand.name]));
          const categories = (response.options.categories || []).map((category) => ({
            ...category,
            brandId: normalizeReferenceId(category.brand),
            brandName: brandNames.get(normalizeReferenceId(category.brand)) || 'Unknown',
          }));
          const categoryNames = new Map(categories.map((category) => [normalizeReferenceId(category._id), category.name]));
          const subcategories = (response.options.subcategories || []).map((subcategory) => ({
            ...subcategory,
            brandId: normalizeReferenceId(subcategory.brand),
            categoryId: normalizeReferenceId(subcategory.category),
            brandName: brandNames.get(normalizeReferenceId(subcategory.brand)) || 'Unknown',
            categoryName: categoryNames.get(normalizeReferenceId(subcategory.category)) || 'Unknown',
          }));
          const subcategoryNames = new Map(subcategories.map((subcategory) => [normalizeReferenceId(subcategory._id), subcategory.name]));
          const extendedSubcategories = (response.options.extendedSubcategories || []).map((extended) => ({
            ...extended,
            brandId: normalizeReferenceId(extended.brand),
            categoryId: normalizeReferenceId(extended.category),
            subcategoryId: normalizeReferenceId(extended.subcategory),
            brandName: brandNames.get(normalizeReferenceId(extended.brand)) || 'Unknown',
            categoryName: categoryNames.get(normalizeReferenceId(extended.category)) || 'Unknown',
            subcategoryName: subcategoryNames.get(normalizeReferenceId(extended.subcategory)) || 'Unknown',
          }));

          const options = { brands, categories, subcategories, extendedSubcategories };
          permissionOptionsRef.current = options;
          setAvailableBrands(brands);
          setAvailableDiscountBrands(brands);
          setAvailableDiscountCategories(categories);
          setAvailableDiscountSubcategories(subcategories);
          setAvailableDiscountExtended(extendedSubcategories);
          return options;
        })
        .catch((error) => {
          permissionOptionsPromiseRef.current = null;
          throw error;
        });
    }

    return permissionOptionsPromiseRef.current;
  };

  const loadBrands = async () => {
    try {
      setLoadingBrands(true);
      await getPermissionOptions();
    } catch (error) {
      console.error('Failed to load dealer permission options:', error);
      message.error(error.message || 'Failed to load dealer permission options');
    } finally {
      setLoadingBrands(false);
    }
  };

  const loadCategories = (brandIds, preselectCategoryIds = null) => {
    setLoadingCategories(true);
    const selectedBrandIds = new Set((brandIds || []).map(normalizeReferenceId));
    const categories = (permissionOptionsRef.current?.categories || []).filter((category) =>
      selectedBrandIds.has(normalizeReferenceId(category.brand))
    );

    setAvailableCategories(categories);
    if (preselectCategoryIds !== null) {
      setSelectedCategories(preselectCategoryIds);
    } else {
      setSelectedCategories([]);
      setAvailableSubcategories([]);
      setSelectedSubcategories([]);
      setAvailableExtended([]);
      setSelectedExtended([]);
    }
    setLoadingCategories(false);
    return categories;
  };

  const loadSubcategories = (brandIds, categoryIds, preselectSubcategoryIds = null) => {
    setLoadingSubcategories(true);
    const selectedBrandIds = new Set((brandIds || []).map(normalizeReferenceId));
    const selectedCategoryIds = new Set((categoryIds || []).map(normalizeReferenceId));
    const subcategories = (permissionOptionsRef.current?.subcategories || []).filter((subcategory) =>
      selectedBrandIds.has(normalizeReferenceId(subcategory.brand)) &&
      selectedCategoryIds.has(normalizeReferenceId(subcategory.category))
    );

    setAvailableSubcategories(subcategories);
    if (preselectSubcategoryIds !== null) {
      setSelectedSubcategories(preselectSubcategoryIds);
    } else {
      setSelectedSubcategories([]);
      setAvailableExtended([]);
      setSelectedExtended([]);
    }
    setLoadingSubcategories(false);
    return subcategories;
  };

  const loadExtended = (brandIds, categoryIds, subcategoryIds, preselectExtendedIds = null) => {
    setLoadingExtended(true);
    const selectedBrandIds = new Set((brandIds || []).map(normalizeReferenceId));
    const selectedCategoryIds = new Set((categoryIds || []).map(normalizeReferenceId));
    const selectedSubcategoryIds = new Set((subcategoryIds || []).map(normalizeReferenceId));
    const extendedItems = (permissionOptionsRef.current?.extendedSubcategories || []).filter((extended) =>
      selectedBrandIds.has(normalizeReferenceId(extended.brand)) &&
      selectedCategoryIds.has(normalizeReferenceId(extended.category)) &&
      selectedSubcategoryIds.has(normalizeReferenceId(extended.subcategory))
    );

    setAvailableExtended(extendedItems);
    setSelectedExtended(preselectExtendedIds !== null ? preselectExtendedIds : []);
    setLoadingExtended(false);
    return extendedItems;
  };

  const clearHierarchyLoading = () => {
    setLoadingBrands(false);
    setLoadingCategories(false);
    setLoadingSubcategories(false);
    setLoadingExtended(false);
  };

  const hydrateHierarchySelections = async (dealer, requestId) => {
    setLoadingBrands(true);
    setLoadingCategories(true);
    setLoadingSubcategories(true);
    setLoadingExtended(true);
    try {
      await getPermissionOptions();
      if (requestId !== detailRequestIdRef.current) return false;

      const brandIds = (dealer.allowedBrands || []).map(normalizeReferenceId).filter(Boolean);
      const categoryIds = (dealer.allowedCategories || []).map(normalizeReferenceId).filter(Boolean);
      const subcategoryIds = (dealer.allowedSubcategories || []).map(normalizeReferenceId).filter(Boolean);
      const extendedIds = (dealer.allowedExtendedSubcategories || []).map(normalizeReferenceId).filter(Boolean);

      setSelectedBrands(brandIds);
      loadCategories(brandIds, categoryIds);
      loadSubcategories(brandIds, categoryIds, subcategoryIds);
      loadExtended(brandIds, categoryIds, subcategoryIds, extendedIds);
      return true;
    } finally {
      if (requestId === detailRequestIdRef.current) {
        clearHierarchyLoading();
      }
    }
  };

  // Fetch dealers from API
  const fetchDealers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getDealers({ limit: 1000, compact: true });

      if (!response.success) {
        throw new Error(response.message || "Failed to fetch dealers");
      }

      if (!Array.isArray(response.dealers)) {
        throw new Error("Dealer list response was invalid");
      }
      const refreshedDealers = response.dealers;
      setDealers(refreshedDealers);
      setFilteredDealers(refreshedDealers);
      setDealerLoadError(null);

      const activeDealer = currentDealerRef.current;
      if (
        activeDealer &&
        !refreshedDealers.some((dealer) => String(dealer._id) === String(activeDealer._id))
      ) {
        currentDealerRef.current = null;
        setCurrentDealer(null);
        setIsModalVisible(false);
        setIsViewMode(false);
        form.resetFields();
      }
      return true;
    } catch (error) {
      console.error("Failed to fetch dealers:", error);
      const errorMessage = error.message || "Failed to fetch dealers";
      setDealerLoadError(errorMessage);
      message.error(errorMessage);
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDropdownData();
    fetchDealers();
    loadBrands(); // Load brands without auto-selection
    loadGoogleMaps(); // Load Google Maps API
  }, [loadGoogleMaps]);

  // Handler functions for hierarchy selection
  const handleBrandSelectionChange = (brandId, isSelected) => {
    let newSelectedBrands;
    
    if (isSelected) {
      newSelectedBrands = [...selectedBrands, brandId];
    } else {
      newSelectedBrands = selectedBrands.filter(id => id !== brandId);
    }
    
    setSelectedBrands(newSelectedBrands);
    loadCategories(newSelectedBrands);
  };

  const handleSelectAllBrands = () => {
    const allBrandIds = availableBrands.map(b => b._id);
    setSelectedBrands(allBrandIds);
    loadCategories(allBrandIds);
  };

  const handleDeselectAllBrands = () => {
    setSelectedBrands([]);
    setAvailableCategories([]);
    setSelectedCategories([]);
    setAvailableSubcategories([]);
    setSelectedSubcategories([]);
    setAvailableExtended([]);
    setSelectedExtended([]);
  };

  const handleCategorySelectionChange = (categoryId, isSelected) => {
    let newSelectedCategories;
    
    if (isSelected) {
      newSelectedCategories = [...selectedCategories, categoryId];
    } else {
      newSelectedCategories = selectedCategories.filter(id => id !== categoryId);
    }
    
    setSelectedCategories(newSelectedCategories);
    loadSubcategories(selectedBrands, newSelectedCategories);
  };

  const handleSelectAllCategories = () => {
    const allCategoryIds = availableCategories.map(c => c._id);
    setSelectedCategories(allCategoryIds);
    loadSubcategories(selectedBrands, allCategoryIds);
  };

  const handleDeselectAllCategories = () => {
    setSelectedCategories([]);
    setAvailableSubcategories([]);
    setSelectedSubcategories([]);
    setAvailableExtended([]);
    setSelectedExtended([]);
  };

  const handleSubcategorySelectionChange = (subcategoryId, isSelected) => {
    let newSelectedSubcategories;
    
    if (isSelected) {
      newSelectedSubcategories = [...selectedSubcategories, subcategoryId];
    } else {
      newSelectedSubcategories = selectedSubcategories.filter(id => id !== subcategoryId);
    }
    
    setSelectedSubcategories(newSelectedSubcategories);
    loadExtended(selectedBrands, selectedCategories, newSelectedSubcategories);
  };

  const handleSelectAllSubcategories = () => {
    const allSubcategoryIds = availableSubcategories.map(s => s._id);
    setSelectedSubcategories(allSubcategoryIds);
    loadExtended(selectedBrands, selectedCategories, allSubcategoryIds);
  };

  const handleDeselectAllSubcategories = () => {
    setSelectedSubcategories([]);
    setAvailableExtended([]);
    setSelectedExtended([]);
  };

  const handleExtendedSelectionChange = (extendedId, isSelected) => {
    if (isSelected) {
      setSelectedExtended([...selectedExtended, extendedId]);
    } else {
      setSelectedExtended(selectedExtended.filter(id => id !== extendedId));
    }
  };

  const handleSelectAllExtended = () => {
    const allExtendedIds = availableExtended.map(e => e._id);
    setSelectedExtended(allExtendedIds);
  };

  const handleDeselectAllExtended = () => {
    setSelectedExtended([]);
  };

  // Extra Discounts Management Functions
  const loadAvailableDiscountTargets = async () => {
    try {
      await getPermissionOptions();

      if (!discountProductsPromiseRef.current) {
        discountProductsPromiseRef.current = apiService.getProducts({
          limit: 10000,
          compact: true,
          includeStock: false,
        }).then((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Failed to load discount products');
          }
          const products = response.products || [];
          setAvailableDiscountProducts(products);
          return products;
        }).catch((error) => {
          discountProductsPromiseRef.current = null;
          throw error;
        });
      }

      await discountProductsPromiseRef.current;
      return true;
    } catch (error) {
      console.error('Failed to load discount targets:', error);
      message.error(error.message || 'Failed to load discount targets');
      return false;
    }
  };

  const getFilteredDiscountTargets = (targetType) => {
    const existingDiscounts = extraDiscounts.filter(d => d.isActive !== false);
    const findById = (items, id) => items.find(item => normalizeReferenceId(item._id) === normalizeReferenceId(id));
    const relationId = (item, primaryKey, fallbackKey) => normalizeReferenceId(item?.[primaryKey] ?? item?.[fallbackKey]);
    const hasDiscount = (type, id) => existingDiscounts.some(discount =>
      discount.targetType === type && normalizeReferenceId(discount.targetId) === normalizeReferenceId(id)
    );

    switch (targetType) {
      case 'brand':
        return availableDiscountBrands.filter(brand => {
          const brandId = normalizeReferenceId(brand._id);
          const hasChildDiscounts = existingDiscounts.some(discount => {
            if (discount.targetType === 'category') {
              return relationId(findById(availableDiscountCategories, discount.targetId), 'brand', 'brandId') === brandId;
            }
            if (discount.targetType === 'subcategory') {
              return relationId(findById(availableDiscountSubcategories, discount.targetId), 'brand', 'brandId') === brandId;
            }
            if (discount.targetType === 'extendedSubcategory') {
              return relationId(findById(availableDiscountExtended, discount.targetId), 'brand', 'brandId') === brandId;
            }
            if (discount.targetType === 'product') {
              return relationId(findById(availableDiscountProducts, discount.targetId), 'brand', 'brandId') === brandId;
            }
            return false;
          });
          return !hasChildDiscounts && !hasDiscount('brand', brandId);
        });

      case 'category':
        return availableDiscountCategories.filter(category => {
          const categoryId = normalizeReferenceId(category._id);
          const parentBrandSelected = hasDiscount('brand', relationId(category, 'brand', 'brandId'));
          const hasChildDiscounts = existingDiscounts.some(discount => {
            if (discount.targetType === 'subcategory') {
              return relationId(findById(availableDiscountSubcategories, discount.targetId), 'category', 'categoryId') === categoryId;
            }
            if (discount.targetType === 'extendedSubcategory') {
              return relationId(findById(availableDiscountExtended, discount.targetId), 'category', 'categoryId') === categoryId;
            }
            if (discount.targetType === 'product') {
              return relationId(findById(availableDiscountProducts, discount.targetId), 'category', 'categoryId') === categoryId;
            }
            return false;
          });
          return !parentBrandSelected && !hasChildDiscounts && !hasDiscount('category', categoryId);
        });

      case 'subcategory':
        return availableDiscountSubcategories.filter(subcategory => {
          const subcategoryId = normalizeReferenceId(subcategory._id);
          const parentSelected =
            hasDiscount('brand', relationId(subcategory, 'brand', 'brandId')) ||
            hasDiscount('category', relationId(subcategory, 'category', 'categoryId'));
          const hasChildDiscounts = existingDiscounts.some(discount => {
            if (discount.targetType === 'extendedSubcategory') {
              return relationId(findById(availableDiscountExtended, discount.targetId), 'subcategory', 'subcategoryId') === subcategoryId;
            }
            if (discount.targetType === 'product') {
              return relationId(findById(availableDiscountProducts, discount.targetId), 'subcategory', 'subcategoryId') === subcategoryId;
            }
            return false;
          });
          return !parentSelected && !hasChildDiscounts && !hasDiscount('subcategory', subcategoryId);
        });

      case 'extendedSubcategory':
        return availableDiscountExtended.filter(extended => {
          const extendedId = normalizeReferenceId(extended._id);
          const parentSelected =
            hasDiscount('brand', relationId(extended, 'brand', 'brandId')) ||
            hasDiscount('category', relationId(extended, 'category', 'categoryId')) ||
            hasDiscount('subcategory', relationId(extended, 'subcategory', 'subcategoryId'));
          const hasChildDiscounts = existingDiscounts.some(discount => {
            if (discount.targetType !== 'product') return false;
            const product = findById(availableDiscountProducts, discount.targetId);
            return [1, 2, 3, 4, 5].some(level =>
              normalizeReferenceId(product?.[`subcategory${level}`]) === extendedId
            );
          });
          return !parentSelected && !hasChildDiscounts && !hasDiscount('extendedSubcategory', extendedId);
        });

      case 'product':
        return availableDiscountProducts.filter(product => {
          const parentSelected =
            hasDiscount('brand', relationId(product, 'brand', 'brandId')) ||
            hasDiscount('category', relationId(product, 'category', 'categoryId')) ||
            hasDiscount('subcategory', relationId(product, 'subcategory', 'subcategoryId')) ||
            [1, 2, 3, 4, 5].some(level =>
              hasDiscount('extendedSubcategory', normalizeReferenceId(product[`subcategory${level}`]))
            );
          return !parentSelected && !hasDiscount('product', product._id);
        });

      default:
        return [];
    }
  };

  const handleAddExtraDiscount = () => {
    if (!discountTargetType || !discountTargetId || !discountPercentage) {
      message.error('Please fill all required fields');
      return;
    }

    if (parseFloat(discountPercentage) < 0 || parseFloat(discountPercentage) > 100) {
      message.error('Discount percentage must be between 0 and 100');
      return;
    }

    const newDiscount = {
      id: Date.now(), // Temporary ID for frontend
      targetType: discountTargetType,
      targetId: discountTargetId,
      targetName: discountTargetName,
      discountPercentage: parseFloat(discountPercentage),
      description: discountDescription,
      isActive: true,
      createdAt: new Date()
    };

    setExtraDiscounts([...extraDiscounts, newDiscount]);
    
    // Reset form
    setDiscountTargetType('');
    setDiscountTargetId('');
    setDiscountTargetName('');
    setDiscountPercentage('');
    setDiscountDescription('');
    setShowAddDiscountModal(false);
    
    // Clear search states
    setDiscountBrandSearch('');
    setDiscountCategorySearch('');
    setDiscountSubcategorySearch('');
    setDiscountExtendedSearch('');
    setDiscountProductSearch('');
    
    message.success('Extra discount added successfully');
  };

  const handleRemoveExtraDiscount = (discountId) => {
    setExtraDiscounts(extraDiscounts.filter(d => d.id !== discountId && d._id !== discountId));
    message.success('Extra discount removed successfully');
  };

  const handleDiscountTargetSelect = (targetType, targetId, targetName) => {
    setDiscountTargetType(targetType);
    setDiscountTargetId(targetId);
    setDiscountTargetName(targetName);
  };

  // Hierarchy Section Component
  const HierarchySection = useCallback(({ 
    title, 
    emoji, 
    selectedCount, 
    totalCount, 
    items, 
    selectedItems, 
    onItemToggle, 
    onSelectAll, 
    onDeselectAll,
    loading,
    groupBy,
    setSelectedItems  // Add this prop to directly update state
  }) => {
    // Group items by parent if groupBy is specified
    const groupItemsByParent = (items, groupByField) => {
      if (!groupByField) return { 'All Items': items };
      
      return items.reduce((groups, item) => {
        const parentName = item[groupByField] || 'Unknown';
        if (!groups[parentName]) {
          groups[parentName] = [];
        }
        groups[parentName].push(item);
        return groups;
      }, {});
    };

    // Handle group-specific select all
    const handleGroupSelectAll = (groupItems) => {
      const groupItemIds = groupItems.map(item => item._id);
      // Add all group items to selected items (avoiding duplicates)
      const newSelectedItems = [...new Set([...selectedItems, ...groupItemIds])];
      setSelectedItems(newSelectedItems);
    };

    // Handle group-specific deselect all
    const handleGroupDeselectAll = (groupItems) => {
      const groupItemIds = groupItems.map(item => item._id);
      // Remove all group items from selected items
      const newSelectedItems = selectedItems.filter(id => !groupItemIds.includes(id));
      setSelectedItems(newSelectedItems);
    };

    return (
      <div className="mb-6 p-4 border border-gray-200 rounded-lg bg-white">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            {emoji} {title} ({selectedCount} of {totalCount} selected)
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              disabled={loading || totalCount === 0}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={onDeselectAll}
              disabled={loading || selectedCount === 0}
              className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50"
            >
              Deselect All
            </button>
          </div>
        </div>
        
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading...</span>
          </div>
        ) : totalCount === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No items available
          </div>
        ) : (
          <div className="space-y-4">
            {groupBy ? (
              // Grouped display with group-specific select/deselect buttons
              Object.entries(groupItemsByParent(items, groupBy)).map(([parentName, groupItems]) => {
                const groupSelectedCount = groupItems.filter(item => selectedItems.includes(item._id)).length;
                const groupTotalCount = groupItems.length;
                
                return (
                  <div key={parentName} className="border border-gray-100 rounded p-3 bg-gray-50">
                    <div className="flex justify-between items-center mb-3">
                      <div className="font-medium text-gray-700 text-sm">
                        From: {parentName} ({groupSelectedCount} of {groupTotalCount} selected)
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleGroupSelectAll(groupItems)}
                          disabled={groupSelectedCount === groupTotalCount}
                          className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={`Select all from ${parentName}`}
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGroupDeselectAll(groupItems)}
                          disabled={groupSelectedCount === 0}
                          className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={`Deselect all from ${parentName}`}
                        >
                          Deselect All
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                      {groupItems.map(item => (
                        <label key={item._id} className="flex items-center space-x-2 p-2 hover:bg-white rounded cursor-pointer bg-white">
                          <input
                            type="checkbox"
                            checked={selectedItems.includes(item._id)}
                            onChange={(e) => onItemToggle(item._id, e.target.checked)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {item.level && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                                  L{item.level}
                                </span>
                              )}
                              <span className="text-sm font-medium text-gray-900 truncate">
                                {item.name}
                              </span>
                            </div>
                            {item.description && (
                              <div className="text-xs text-gray-500 truncate">
                                {item.description}
                              </div>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              // Flat display
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {items.map(item => (
                  <label key={item._id} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(item._id)}
                      onChange={(e) => onItemToggle(item._id, e.target.checked)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {item.level && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                            L{item.level}
                          </span>
                        )}
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {item.name}
                        </span>
                      </div>
                      {item.description && (
                        <div className="text-xs text-gray-500 truncate">
                          {item.description}
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowDealerCategoryDropdown(false);
        setShowDealerTypeDropdown(false);
        setShowRegionDropdown(false);
        setShowSalesExecutiveDropdown(false);
        
        // Close discount dropdowns
        setShowDiscountBrandDropdown(false);
        setShowDiscountCategoryDropdown(false);
        setShowDiscountSubcategoryDropdown(false);
        setShowDiscountExtendedDropdown(false);
        setShowDiscountProductDropdown(false);
      }
      
      // Close manual Google Places dropdown when clicking outside
      if (!event.target.closest('[data-google-places-container]')) {
        setShowManualDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    filterDealers();
  }, [searchText, filters, dealers]);

  const handleSearch = (value) => {
    setSearchText(value);
  };

  const handleFilterChange = (key, value) => {
    setFilters({
      ...filters,
      [key]: value,
    });
    setActiveFilter(true);
  };

  const clearFilters = () => {
    setFilters({
      status: null,
      region: null,
      dealerCategory: null,
      dealerType: null,
      route: null,
    });
    setSearchText("");
    setActiveFilter(false);
  };

  const filterDealers = () => {
    let result = dealers;

    if (searchText) {
      result = result.filter(
        (dealer) =>
          dealer.name?.toLowerCase().includes(searchText.toLowerCase()) ||
          dealer.code?.toLowerCase().includes(searchText.toLowerCase()) ||
          dealer.contactPerson
            ?.toLowerCase()
            .includes(searchText.toLowerCase()) ||
          dealer.phone?.includes(searchText)
      );
    }

    if (filters.status !== null) {
      result = result.filter((dealer) => dealer.isActive === filters.status);
    }

    if (filters.region) {
      result = result.filter((dealer) => {
        const rid = dealer.regionId && typeof dealer.regionId === 'object' ? dealer.regionId._id : dealer.regionId;
        return rid === filters.region;
      });
    }

    if (filters.dealerCategory) {
      result = result.filter((dealer) => {
        if (!dealer.dealerCategory) return false;
        return dealer.dealerCategory.some(cat => {
          const catId = typeof cat === 'object' ? cat._id : cat;
          return catId === filters.dealerCategory;
        });
      });
    }

    if (filters.dealerType) {
      result = result.filter((dealer) => dealer.dealerType === filters.dealerType);
    }

    if (filters.route) {
      result = result.filter((dealer) => {
        const rid = dealer.routeId && typeof dealer.routeId === 'object' ? dealer.routeId._id : dealer.routeId;
        return rid === filters.route;
      });
    }

    setFilteredDealers(result);
  };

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
    const filteredOptions = useMemo(() => 
      options.filter(option =>
        option.name?.toLowerCase().includes(searchValue.toLowerCase())
      ), [options, searchValue]
    );

    const handleInputChange = useCallback((e) => {
      onSearchChange(e.target.value);
      setShowDropdown(true);
    }, [onSearchChange, setShowDropdown]);

    const handleFocus = useCallback(() => {
      setShowDropdown(true);
    }, [setShowDropdown]);

    const handleOptionClick = useCallback((option) => {
      onChange(option._id || option.id);
      onSearchChange(option.name);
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
                  onClick={() => handleOptionClick(option)}
                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{option.name}</div>
                      {option.description && (
                        <div className="text-sm text-gray-500">{option.description}</div>
                      )}
                      {option.code && (
                        <div className="text-sm text-gray-500">{option.code}</div>
                      )}
                    </div>
                    {option.empId && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {option.empId}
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
              {options.find(opt => (opt._id || opt.id) === value)?.name}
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

  // Multi-select dropdown component for categories
  const MultiSelectDropdown = useCallback(({ 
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
    const filteredOptions = useMemo(() => 
      options.filter(option =>
        option.name?.toLowerCase().includes(searchValue.toLowerCase())
      ), [options, searchValue]
    );

    const handleInputChange = useCallback((e) => {
      onSearchChange(e.target.value);
      setShowDropdown(true);
    }, [onSearchChange, setShowDropdown]);

    const handleFocus = useCallback(() => {
      setShowDropdown(true);
    }, [setShowDropdown]);

    const handleOptionClick = useCallback((option) => {
      const currentValues = value || [];
      const isSelected = currentValues.includes(option._id || option.id);
      
      if (isSelected) {
        // Remove from selection
        onChange(currentValues.filter(id => id !== (option._id || option.id)));
      } else {
        // Add to selection
        onChange([...currentValues, option._id || option.id]);
      }
    }, [value, onChange]);

    const handleRemoveSelected = useCallback((optionId) => {
      const currentValues = value || [];
      onChange(currentValues.filter(id => id !== optionId));
    }, [value, onChange]);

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
              filteredOptions.map(option => {
                const isSelected = (value || []).includes(option._id || option.id);
                return (
                  <button
                    key={option._id || option.id}
                    type="button"
                    onClick={() => handleOptionClick(option)}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                      isSelected ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-gray-900">{option.name}</div>
                        {option.description && (
                          <div className="text-sm text-gray-500">{option.description}</div>
                        )}
                      </div>
                      {isSelected && (
                        <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-3 text-gray-500 text-center">No options found</div>
            )}
          </div>
        )}
        
        {/* Show selected values below the input */}
        {value && value.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {value.map(optionId => {
              const option = options.find(opt => (opt._id || opt.id) === optionId);
              return option ? (
                <span key={optionId} className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                  {option.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveSelected(optionId)}
                    className="ml-2 text-blue-600 hover:text-blue-800"
                  >
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ) : null;
            })}
          </div>
        )}
      </div>
    );
  }, []);

  const handleAddDealer = () => {
    detailRequestIdRef.current += 1;
    currentDealerRef.current = null;
    originalDealerCategoryIdsRef.current = [];
    setCurrentDealer(null);
    setLoading(false);
    clearHierarchyLoading();
    form.resetFields();
    setUploadedDocuments({
      panDocument: [],
      aadharDocument: [],
      gstDocument: [],
      documents: [],
    });
    setDealerCategorySearch('');
    setDealerTypeSearch('');
    setRegionSearch('');
    setRouteSearch('');
    setSalesExecutiveSearch('');
    setShowDealerCategoryDropdown(false);
    setShowDealerTypeDropdown(false);
    setShowRegionDropdown(false);
    setShowRouteDropdown(false);
    setShowSalesExecutiveDropdown(false);
    setSelectedBrands([]);
    setSelectedCategories([]);
    setSelectedSubcategories([]);
    setSelectedExtended([]);
    setAvailableCategories([]);
    setAvailableSubcategories([]);
    setAvailableExtended([]);
    setExtraDiscounts([]);
    setSelectedLocation(null);
    setGooglePlacesInputValue('');
    setManualPredictions([]);
    setShowManualDropdown(false);

    if (!permissionOptionsRef.current) {
      loadBrands();
    }
    loadAvailableDiscountTargets();

    setIsViewMode(false);
    setFormActiveTab("1");
    setIsModalVisible(true);
  };

  const handleEditDealer = async (dealerSummary) => {
    const requestId = ++detailRequestIdRef.current;
    setIsModalVisible(false);
    setLoading(true);
    clearHierarchyLoading();

    try {
      const response = await apiService.getDealer(dealerSummary._id);
      if (requestId !== detailRequestIdRef.current) return;
      if (!response.success || !response.dealer) {
        throw new Error(response.message || 'Failed to load dealer details');
      }

      const dealer = response.dealer;
      const hierarchyHydrated = await hydrateHierarchySelections(dealer, requestId);
      if (!hierarchyHydrated || requestId !== detailRequestIdRef.current) return;

      const dealerCategoryIds = (dealer.dealerCategory || []).map(normalizeReferenceId).filter(Boolean);
      const regionId = normalizeReferenceId(dealer.regionId) || undefined;
      const routeId = normalizeReferenceId(dealer.routeId) || undefined;
      const salesExecutiveId = normalizeReferenceId(dealer.salesExecutiveId) || undefined;
      originalDealerCategoryIdsRef.current = dealerCategoryIds;

      form.setFieldsValue({
        ...dealer,
        appAccess: dealer.appAccess !== false,
        dealerCategory: dealerCategoryIds[0],
        dealerType: dealer.dealerType,
        regionId,
        routeId,
        salesExecutiveId,
      });

      setExtraDiscounts((dealer.extraDiscounts || []).map(discount => ({
        ...discount,
        id: discount._id || Date.now() + Math.random(),
      })));
      loadAvailableDiscountTargets();

      const locationValue = dealer.location?.formattedAddress || dealer.address || '';
      setSelectedLocation(dealer.location?.formattedAddress ? dealer.location : null);
      setGooglePlacesInputValue(locationValue);
      setManualPredictions([]);
      setShowManualDropdown(false);

      const apiBase = apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api';
      const serverBase = apiBase.replace('/api', '');
      setUploadedDocuments({
        panDocument: (dealer.panDocument || []).map((doc) => ({
          ...doc,
          url: doc.url?.startsWith("http") ? doc.url : `${serverBase}${doc.url}`,
        })),
        aadharDocument: (dealer.aadharDocument || []).map((doc) => ({
          ...doc,
          url: doc.url?.startsWith("http") ? doc.url : `${serverBase}${doc.url}`,
        })),
        gstDocument: (dealer.gstDocument || []).map((doc) => ({
          ...doc,
          url: doc.url?.startsWith("http") ? doc.url : `${serverBase}${doc.url}`,
        })),
        documents: (dealer.documents || []).map((doc) => ({
          ...doc,
          url: doc.url?.startsWith("http") ? doc.url : `${serverBase}${doc.url}`,
        })),
      });

      const dealerCategory = typeof dealer.dealerCategory?.[0] === 'object'
        ? dealer.dealerCategory[0]
        : dealerCategories.find(cat => normalizeReferenceId(cat._id || cat.id) === dealerCategoryIds[0]);
      const region = typeof dealer.regionId === 'object'
        ? dealer.regionId
        : regions.find(item => normalizeReferenceId(item._id || item.id) === regionId);
      const route = typeof dealer.routeId === 'object'
        ? dealer.routeId
        : routes.find(item => normalizeReferenceId(item._id || item.id) === routeId);
      const salesExecutive = typeof dealer.salesExecutiveId === 'object'
        ? dealer.salesExecutiveId
        : salesExecutives.find(item => normalizeReferenceId(item._id || item.id) === salesExecutiveId);

      setDealerCategorySearch(dealerCategory?.name || '');
      setDealerTypeSearch(dealer.dealerType || '');
      setRegionSearch(region?.name || '');
      setRouteSearch(route?.name || '');
      setSalesExecutiveSearch(salesExecutive?.name || '');

      currentDealerRef.current = dealer;
      setCurrentDealer(dealer);
      setIsViewMode(false);
      setFormActiveTab("1");
      setIsModalVisible(true);
    } catch (error) {
      if (requestId === detailRequestIdRef.current) {
        currentDealerRef.current = null;
        setCurrentDealer(null);
        message.error(error.message || 'Failed to load dealer details');
      }
    } finally {
      if (requestId === detailRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleViewDealer = async (dealerSummary) => {
    const requestId = ++detailRequestIdRef.current;
    setIsModalVisible(false);
    setLoading(true);
    clearHierarchyLoading();

    try {
      const response = await apiService.getDealer(dealerSummary._id);
      if (requestId !== detailRequestIdRef.current) return;
      if (!response.success || !response.dealer) {
        throw new Error(response.message || 'Failed to load dealer details');
      }

      currentDealerRef.current = response.dealer;
      setCurrentDealer(response.dealer);
      setIsViewMode(true);
      setIsModalVisible(true);
    } catch (error) {
      if (requestId === detailRequestIdRef.current) {
        currentDealerRef.current = null;
        setCurrentDealer(null);
        message.error(error.message || 'Failed to load dealer details');
      }
    } finally {
      if (requestId === detailRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleDeleteDealer = async (dealerId) => {
    try {
      const response = await apiService.deleteDealer(dealerId);
      if (response.success) {
        message.success("Dealer deleted successfully");
        fetchDealers();
      }
    } catch (error) {
      message.error(error.message || "Failed to delete dealer");
    }
  };

  const handleSubmit = () => {
    form
      .validateFields()
      .then(async (values) => {
        setLoading(true);
        try {
          console.log('📝 Form values before processing:', values);

          // Manual check for required fields that may be on unvisited tabs
          const missingFields = [];
          if (!values.dealerCategory) missingFields.push({ tab: "1", label: "Dealer Category", tabName: "Basic Information" });
          if (!values.dealerType)     missingFields.push({ tab: "1", label: "Dealer Type",     tabName: "Basic Information" });
          if (!values.name)           missingFields.push({ tab: "2", label: "Dealer Name",      tabName: "Contact Information" });
          if (!values.contactPerson)  missingFields.push({ tab: "2", label: "Contact Person",   tabName: "Contact Information" });
          if (!values.phone)          missingFields.push({ tab: "2", label: "Phone Number",     tabName: "Contact Information" });
          if (!values.address && !values.altAddress) missingFields.push({ tab: "2", label: "Primary Address or Alternate Address (at least one required)", tabName: "Contact Information" });
          if (!values.regionId)       missingFields.push({ tab: "4", label: "Region",           tabName: "Business Information" });
          if (!values.salesExecutiveId) missingFields.push({ tab: "4", label: "Sales Executive", tabName: "Business Information" });
          if (
            values.creditLimit === null ||
            values.creditLimit === undefined ||
            values.creditLimit === "" ||
            !Number.isFinite(Number(values.creditLimit)) ||
            Number(values.creditLimit) <= 0
          ) {
            missingFields.push({ tab: "4", label: "Credit Limit (must be greater than zero)", tabName: "Business Information" });
          }

          if (missingFields.length > 0) {
            // Switch to the first tab that has a missing field
            setFormActiveTab(missingFields[0].tab);

            // Group by tab for a clear message
            const byTab = missingFields.reduce((acc, f) => {
              if (!acc[f.tabName]) acc[f.tabName] = [];
              acc[f.tabName].push(f.label);
              return acc;
            }, {});

            const lines = Object.entries(byTab)
              .map(([tabName, fields]) => `📋 ${tabName}:\n   • ${fields.join('\n   • ')}`)
              .join('\n\n');

            Modal.warning({
              title: '⚠️ Required Fields Missing',
              content: (
                <div style={{ whiteSpace: 'pre-line', marginTop: 8 }}>
                  <p style={{ marginBottom: 12, color: '#555' }}>Please fill in the following required fields before saving:</p>
                  {Object.entries(byTab).map(([tabName, fields]) => (
                    <div key={tabName} style={{ marginBottom: 12 }}>
                      <div style={{ fontWeight: 600, color: '#1677ff', marginBottom: 4 }}>📋 {tabName}</div>
                      {fields.map(f => (
                        <div key={f} style={{ paddingLeft: 16, color: '#d4380d' }}>• {f}</div>
                      ))}
                    </div>
                  ))}
                </div>
              ),
              okText: 'Go to First Error',
              onOk: () => setFormActiveTab(missingFields[0].tab),
            });
            setLoading(false);
            return;
          }
          
          values.creditLimit = Number(values.creditLimit);
          values.appAccess = Boolean(values.appAccess);
          if (currentDealer) {
            // Opening balances are creation-only; never send preserved form metadata on updates.
            delete values.openingBalance;
            delete values.openingBalanceType;
            delete values.openingBalanceDate;
          } else if (values.openingBalanceDate) {
            const openingDate = dayjs(values.openingBalanceDate);
            if (!openingDate.isValid()) {
              message.error("Opening Balance Date: Please select a valid date");
              setLoading(false);
              return;
            }
            values.openingBalanceDate = openingDate.toISOString();
          }

          // Preserve all existing category IDs unless the scalar control changes the first one.
          if (values.dealerCategory) {
            const selectedCategoryId = normalizeReferenceId(
              Array.isArray(values.dealerCategory) ? values.dealerCategory[0] : values.dealerCategory
            );
            const originalCategoryIds = originalDealerCategoryIdsRef.current;
            values.dealerCategory = currentDealer &&
              originalCategoryIds.length > 0 &&
              selectedCategoryId === normalizeReferenceId(originalCategoryIds[0])
              ? [...originalCategoryIds]
              : [selectedCategoryId];
          }

          // Dealer type is stored by name; also accept a legacy option ID defensively.
          if (values.dealerType) {
            const selectedType = dealerTypes.find(type =>
              type.name === values.dealerType || (type._id || type.id) === values.dealerType
            );
            values.dealerType = selectedType?.name || values.dealerType;
          }

          // Add hierarchy selections
          values.allowedBrands = selectedBrands;
          values.allowedCategories = selectedCategories;
          values.allowedSubcategories = selectedSubcategories;
          values.allowedExtendedSubcategories = selectedExtended;

          // Add extra discounts
          values.extraDiscounts = extraDiscounts.map(discount => ({
            targetType: discount.targetType,
            targetId: discount.targetId,
            targetName: discount.targetName,
            discountPercentage: discount.discountPercentage,
            description: discount.description || '',
            isActive: discount.isActive !== false
          }));

          // Add location data if available
          if (selectedLocation) {
            values.location = selectedLocation;
          }

          // Validation: Check if at least some product permissions are selected
          const totalPermissions = (values.allowedBrands?.length || 0) + 
                                 (values.allowedCategories?.length || 0) + 
                                 (values.allowedSubcategories?.length || 0) + 
                                 (values.allowedExtendedSubcategories?.length || 0);

          if (totalPermissions === 0) {
            // Navigate to the Product Permissions tab so the user sees what's missing
            setFormActiveTab("3");
            message.warning('⚠️ Please select at least some product permissions in the "Product Permissions" tab before saving the dealer. Dealers need access to products to place orders.');
            setLoading(false);
            return;
          }

          let response;
          if (currentDealer) {
            response = await apiService.updateDealer(currentDealer._id, values);
          } else {
            response = await apiService.createDealer(values);
          }

          if (response.success) {
            const dealerId = currentDealer
              ? currentDealer._id
              : response.dealer._id;

            // Upload documents if any NEW documents exist (with originFileObj)
            console.log("Checking uploaded documents:", uploadedDocuments);
            const hasNewDocuments = Object.values(uploadedDocuments).some(
              (docs) => docs.some((doc) => doc.originFileObj)
            );
            console.log("Has new documents:", hasNewDocuments);

            if (hasNewDocuments) {
              const formData = new FormData();

              // Add files to FormData
              uploadedDocuments.panDocument.forEach((doc) => {
                if (doc.originFileObj) {
                  formData.append("panDocument", doc.originFileObj);
                }
              });

              uploadedDocuments.aadharDocument.forEach((doc) => {
                if (doc.originFileObj) {
                  formData.append("aadharDocument", doc.originFileObj);
                }
              });

              uploadedDocuments.gstDocument.forEach((doc) => {
                if (doc.originFileObj) {
                  formData.append("gstDocument", doc.originFileObj);
                }
              });

              uploadedDocuments.documents.forEach((doc) => {
                if (doc.originFileObj) {
                  formData.append("documents", doc.originFileObj);
                }
              });

              try {
                console.log("=== FRONTEND UPLOAD DEBUG ===");
                console.log("Uploading documents for dealer:", dealerId);
                console.log("Uploaded documents state:", uploadedDocuments);
                console.log(
                  "FormData entries:",
                  Array.from(formData.entries()).map(([key, value]) => [
                    key,
                    value instanceof File ? `File: ${value.name}` : value,
                  ])
                );
                console.log("Calling upload API for dealer:", dealerId);
                console.log("==============================");
                const uploadResponse = await apiService.uploadDealerDocuments(
                  dealerId,
                  formData
                );
                console.log("Document upload response:", uploadResponse);
                message.success(
                  `Dealer ${
                    currentDealer ? "updated" : "created"
                  } successfully with documents and ${totalPermissions} product permissions`
                );
              } catch (docError) {
                console.error("Document upload error:", docError);
                const errorMessage =
                  docError.response?.data?.message ||
                  docError.message ||
                  "Unknown error";
                message.warning(
                  `Dealer ${
                    currentDealer ? "updated" : "created"
                  } successfully, but document upload failed: ${errorMessage}`
                );
              }
            } else {
              message.success(
                `Dealer ${currentDealer ? "updated" : "created"} successfully with ${totalPermissions} product permissions`
              );
            }

            setIsModalVisible(false);
            await fetchDealers();
            form.resetFields();
            setUploadedDocuments({
              panDocument: [],
              aadharDocument: [],
              gstDocument: [],
              documents: [],
            });
          }
        } catch (error) {
          console.error("Dealer operation error:", error);
          const errorMessage =
            error.response?.data?.message || error.message || "Unknown error";
          message.error(
            `Failed to ${
              currentDealer ? "update" : "create"
            } dealer: ${errorMessage}`
          );
        } finally {
          setLoading(false);
        }
      })
      .catch((errorInfo) => {
        console.log("Form validation failed:", errorInfo);
        
        // Field → tab mapping so the user lands on the right tab immediately
        const fieldTabMap = {
          dealerCategory:    "1",
          dealerType:        "1",
          name:              "2",
          contactPerson:     "2",
          phone:             "2",
          email:             "2",
          address:           "2",
          altAddress:        "2",
          city:              "2",
          state:             "2",
          pincode:           "2",
          gstNumber:         "2",
          panNumber:         "2",
          aadharNumber:      "2",
          regionId:          "4",
          routeId:           "4",
          salesExecutiveId:  "4",
          creditLimit:       "4",
          creditDays:        "4",
          cdCreditDays:      "4",
          openingBalance:    "2",
        };

        // Extract specific field errors
        const { errorFields } = errorInfo;
        
        if (errorFields && errorFields.length > 0) {
          // Get the first error field
          const firstError = errorFields[0];
          const fieldName = Array.isArray(firstError.name) ? firstError.name[0] : firstError.name;
          const errorMessage = firstError.errors[0];

          // Navigate to the tab that contains the first error
          const targetTab = fieldTabMap[fieldName];
          if (targetTab) {
            setFormActiveTab(targetTab);
          }
          
          // Create a user-friendly field name mapping
          const fieldLabels = {
            name:              'Dealer Name',
            dealerCode:        'Dealer Code',
            contactPerson:     'Contact Person',
            phone:             'Phone Number',
            email:             'Email',
            address:           'Address',
            altAddress:        'Alternate Address',
            city:              'City',
            state:             'State',
            pincode:           'Pincode',
            dealerCategory:    'Dealer Category',
            dealerType:        'Dealer Type',
            regionId:          'Region',
            routeId:           'Route',
            salesExecutiveId:  'Sales Executive',
            gstNumber:         'GST Number',
            panNumber:         'PAN Number',
            aadharNumber:      'Aadhar Number',
            creditLimit:       'Credit Limit',
            creditDays:        'Credit Days',
            cdCreditDays:      'CD Credit Days',
            openingBalance:    'Opening Balance',
          };
          
          const friendlyFieldName = fieldLabels[fieldName] || fieldName;
          
          // Show specific error message
          message.error({
            content: `${friendlyFieldName}: ${errorMessage}`,
            duration: 5,
            style: { marginTop: '20vh' },
          });
          
          // If there are multiple errors, show a summary count
          if (errorFields.length > 1) {
            const errorCount = errorFields.length;
            setTimeout(() => {
              message.warning({
                content: `Please fix ${errorCount} validation error${errorCount > 1 ? 's' : ''} in the form`,
                duration: 4,
              });
            }, 500);
          }
          
          // Scroll to the first error field after tab switch settles
          setTimeout(() => form.scrollToField(firstError.name), 100);
        } else {
          message.error("Please fill in all required fields correctly");
        }
      });
  };

  const handleDownload = async (file) => {
    try {
      if (file.originFileObj) {
        // For newly uploaded files (not yet saved)
        const url = URL.createObjectURL(file.originFileObj);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(url);
      } else if (file.url) {
        // For files stored on server - construct proper URL
        let serverUrl;
        if (file.url.startsWith("http")) {
          serverUrl = file.url;
        } else {
          // Get API base URL and remove /api to get server root
          const apiBase = apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api';
          const serverBase = apiBase.replace('/api', '');
          serverUrl = `${serverBase}${file.url}`;
        }

        const link = document.createElement("a");
        link.href = serverUrl;
        link.setAttribute("download", file.name);
        link.setAttribute("target", "_blank");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        message.error("No file available for download");
      }
    } catch (err) {
      console.error("Download error:", err);
      message.error("Download failed");
    }
  };

  const handlePreview = (file) => {
    // Ensure the file has the correct URL for preview
    let previewUrl;
    if (file.url?.startsWith("http")) {
      previewUrl = file.url;
    } else if (file.url) {
      // Get API base URL and remove /api to get server root
      const apiBase = apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api';
      const serverBase = apiBase.replace('/api', '');
      previewUrl = `${serverBase}${file.url}`;
    } else {
      previewUrl = file.url;
    }

    const previewFile = {
      ...file,
      url: previewUrl,
    };
    setCurrentDocument(previewFile);
    setDocumentPreviewVisible(true);
  };

  const handleDocumentUpload = (documentType, file) => {
    console.log("Uploading document:", documentType, file.name);
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error("File must be smaller than 5MB!");
      return Upload.LIST_IGNORE;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      message.error("Only images, PDF, and Word documents are allowed!");
      return Upload.LIST_IGNORE;
    }

    // Create document object
    const documentObj = {
      uid: file.uid,
      name: file.name,
      status: "done",
      url: URL.createObjectURL(file),
      type: file.type,
      size: file.size,
      uploadDate: new Date(),
      originFileObj: file,
    };

    // Update uploaded documents state
    setUploadedDocuments((prev) => {
      const newState = {
        ...prev,
        [documentType]:
          documentType === "documents"
            ? [...prev[documentType], documentObj]
            : [documentObj], // Single file for PAN, Aadhar, GST
      };
      console.log("Updated documents state:", newState);
      return newState;
    });

    return false; // Prevent auto upload
  };

  const handleDocumentRemove = (documentType, file) => {
    setUploadedDocuments((prev) => ({
      ...prev,
      [documentType]: prev[documentType].filter((doc) => doc.uid !== file.uid),
    }));
  };

  const getDocumentUploadProps = (documentType, multiple = false) => ({
    beforeUpload: (file) => handleDocumentUpload(documentType, file),
    onRemove: (file) => handleDocumentRemove(documentType, file),
    fileList: uploadedDocuments[documentType] || [],
    multiple,
    showUploadList: {
      showPreviewIcon: true,
      showRemoveIcon: true,
      showDownloadIcon: true,
    },
    onPreview: handlePreview,
    onDownload: handleDownload,
  });

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = (file) => {
    const extension = file.name?.split(".").pop().toLowerCase();
    if (["jpg", "jpeg", "png", "gif", "bmp"].includes(extension)) {
      return <FileImageOutlined style={{ color: "#52c41a" }} />;
    } else if (["pdf"].includes(extension)) {
      return <FilePdfOutlined style={{ color: "#ff4d4f" }} />;
    } else if (["doc", "docx"].includes(extension)) {
      return <FileWordOutlined style={{ color: "#1890ff" }} />;
    } else if (["xls", "xlsx"].includes(extension)) {
      return <FileExcelOutlined style={{ color: "#52c41a" }} />;
    } else if (["zip", "rar"].includes(extension)) {
      return <FileZipOutlined style={{ color: "#fa8c16" }} />;
    }
    return <FileOutlined />;
  };

  const getColumnSearchProps = (dataIndex) => ({
    filterDropdown: ({
      setSelectedKeys,
      selectedKeys,
      confirm,
      clearFilters,
    }) => (
      <div style={{ padding: 8 }}>
        <Input
          ref={searchInput}
          placeholder={`Search ${dataIndex}`}
          value={selectedKeys[0]}
          onChange={(e) =>
            setSelectedKeys(e.target.value ? [e.target.value] : [])
          }
          onPressEnter={() => confirm()}
          style={{ marginBottom: 8, display: "block" }}
        />
        <Space>
          <Button
            type="primary"
            onClick={() => confirm()}
            icon={<SearchOutlined />}
            size="small"
            style={{ width: 90 }}
          >
            Search
          </Button>
          <Button
            onClick={() => clearFilters()}
            size="small"
            style={{ width: 90 }}
          >
            Reset
          </Button>
        </Space>
      </div>
    ),
    filterIcon: (filtered) => (
      <SearchOutlined style={{ color: filtered ? "#1890ff" : undefined }} />
    ),
    onFilter: (value, record) =>
      record[dataIndex]
        ? record[dataIndex]
            .toString()
            .toLowerCase()
            .includes(value.toLowerCase())
        : "",
    filterDropdownProps: {
      onOpenChange: (visible) => {
        if (visible) {
          setTimeout(() => searchInput.current?.select(), 100);
        }
      },
    },
    render: (text) =>
      searchText ? (
        <Highlighter
          highlightStyle={{ backgroundColor: "#ffc069", padding: 0 }}
          searchWords={[searchText]}
          autoEscape
          textToHighlight={text ? text.toString() : ""}
        />
      ) : (
        text
      ),
  });

  const columns = [
    {
      title: "Dealer Code",
      dataIndex: "code",
      key: "code",
      ...getColumnSearchProps("code"),
      sorter: (a, b) => a.code.localeCompare(b.code),
      fixed: "left",
      width: 120,
    },
    {
      title: "Dealer Category",
      dataIndex: "dealerCategory",
      key: "dealerCategory",
      render: (cats) => (
        <Space>
          {Array.isArray(cats) && cats.length > 0
            ? cats.map((cat) => {
                // Handle both populated objects and string IDs
                const categoryId = typeof cat === 'object' ? cat._id : cat;
                const categoryName = typeof cat === 'object' ? cat.name : (
                  dealerCategories.find(c => (c._id || c.id) === cat)?.name || cat
                );
                const categoryColor = typeof cat === 'object' ? cat.color : (
                  dealerCategories.find(c => (c._id || c.id) === cat)?.color || '#666'
                );
                return (
                  <Tag key={categoryId} color={categoryColor}>
                    {categoryName}
                  </Tag>
                );
              })
            : null}
        </Space>
      ),
      filters: dealerCategories.map((cat) => ({
        text: cat.name,
        value: cat._id || cat.id,
      })),
      onFilter: (value, record) => {
        if (!record.dealerCategory) return false;
        return record.dealerCategory.some(cat => {
          const catId = typeof cat === 'object' ? cat._id : cat;
          return catId === value;
        });
      },
    },
    {
      title: "Dealer Name",
      dataIndex: "name",
      key: "name",
      ...getColumnSearchProps("name"),
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>{name}</span>
          {record.location?.coordinates?.lat && (
            <EnvironmentOutlined 
              style={{ color: '#52c41a', fontSize: 14 }} 
              title="Location available"
            />
          )}
        </div>
      ),
    },
    {
      title: "Dealer Type",
      dataIndex: "dealerType",
      key: "dealerType",
      ...getColumnSearchProps("dealerType"),
      sorter: (a, b) => a.dealerType.localeCompare(b.dealerType),
      filters: dealerTypes.map((type) => ({
        text: type.name,
        value: type.name,
      })),
      onFilter: (value, record) => record.dealerType === value,
      render: (type) => (
        <Tag
          color={
            type === "Distributor"
              ? "purple"
              : type === "Retail"
              ? "green"
              : "orange"
          }
        >
          {type}
        </Tag>
      ),
    },
    {
      title: "Contact Person",
      dataIndex: "contactPerson",
      key: "contactPerson",
      ...getColumnSearchProps("contactPerson"),
    },
    {
      title: "Region",
      dataIndex: "regionId",
      key: "regionId",
      render: (region) => {
        // Handle both populated objects and string IDs
        if (typeof region === 'object' && region) {
          return `${region.name}${region.code ? ` (${region.code})` : ""}`;
        }
        const regionObj = regions.find((r) => (r._id || r.id) === region);
        return regionObj
          ? `${regionObj.name}${regionObj.code ? ` (${regionObj.code})` : ""}`
          : "-";
      },
      filters: regions.map((region) => ({
        text: `${region.name}${region.code ? ` (${region.code})` : ""}`,
        value: region._id || region.id,
      })),
      onFilter: (value, record) => {
        const regionId = typeof record.regionId === 'object' ? record.regionId._id : record.regionId;
        return regionId === value;
      },
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (s) => (
        <Badge
          status={s ? "success" : "error"}
          text={s ? "Active" : "Inactive"}
        />
      ),
      filters: [
        { text: "Active", value: true },
        { text: "Inactive", value: false },
      ],
      onFilter: (value, record) => record.isActive === value,
    },
    {
      title: "App Access",
      dataIndex: "appAccess",
      key: "appAccess",
      render: (val) => (
        <Tag color={val !== false ? "green" : "default"}>
          {val !== false ? "Enabled" : "Disabled"}
        </Tag>
      ),
      filters: [
        { text: "Enabled", value: true },
        { text: "Disabled", value: false },
      ],
      onFilter: (value, record) => (record.appAccess !== false) === value,
    },
    {
      title: "Created At",
      dataIndex: "createdAt",
      key: "createdAt",
      sorter: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      render: (date) => (date ? dayjs(date).format("DD-MM-YYYY") : "-"),
      width: 120,
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 120,
      render: (_, record) => (
        <Dropdown
          menu={{
            items: [
              {
                key: "view",
                label: "View Details",
                icon: <EyeOutlined />,
                onClick: () => handleViewDealer(record),
              },
              {
                key: "map",
                label: "View on Map",
                icon: <EnvironmentOutlined />,
                disabled: !record.location?.coordinates?.lat,
                onClick: () => {
                  if (record.location?.coordinates?.lat) {
                    setSelectedDealerForMap(record);
                    setMapModalVisible(true);
                  } else {
                    message.warning('Location not available for this dealer');
                  }
                },
              },
              {
                key: "edit",
                label: "Edit",
                icon: <EditOutlined />,
                onClick: () => handleEditDealer(record),
              },
              {
                key: "toggle-status",
                label: record.isActive ? "Mark Inactive" : "Mark Active",
                icon: record.isActive ? <StopOutlined /> : <CheckCircleOutlined />,
                onClick: async () => {
                  try {
                    await apiService.updateDealer(record._id, { isActive: !record.isActive });
                    message.success(`Dealer marked as ${!record.isActive ? 'Active' : 'Inactive'}`);
                    fetchDealers();
                  } catch (err) {
                    message.error('Failed to update dealer status');
                  }
                },
              },
              {
                key: "delete",
                label: "Delete",
                icon: <DeleteOutlined />,
                danger: true,
                onClick: () => handleDeleteDealer(record._id),
              },
            ],
          }}
          trigger={["click"]}
          placement="bottomRight"
        >
          <Button type="text" icon={<MoreOutlined />} />
        </Dropdown>
      ),
    },
  ];

  const exportToExcel = async () => {
    try {
      const dataToExport = filteredDealers.length > 0 ? filteredDealers : dealers;

      const exportData = dataToExport.map((dealer) => ({
        "Dealer Code": dealer.code,
        "Dealer Name": dealer.name,
        "Contact Person": dealer.contactPerson,
        Phone: dealer.phone,
        Email: dealer.email || "",
        Address: dealer.address,
        City: dealer.location?.addressComponents?.city || "",
        State: dealer.location?.addressComponents?.state || "",
        "PIN Code": dealer.location?.addressComponents?.postalCode || "",
        Latitude: dealer.location?.coordinates?.lat || "",
        Longitude: dealer.location?.coordinates?.lng || "",
        "Alternate Address": dealer.altAddress || "",
        Region: typeof dealer.regionId === 'object' && dealer.regionId
          ? dealer.regionId.name
          : regions.find((r) => (r._id || r.id) === dealer.regionId)?.name || "",
        "Sales Executive": typeof dealer.salesExecutiveId === 'object' && dealer.salesExecutiveId
          ? dealer.salesExecutiveId.name
          : salesExecutives.find((se) => (se._id || se.id) === dealer.salesExecutiveId)?.name || "",
        "Dealer Categories": dealer.dealerCategory
          ?.map((cat) => {
            if (typeof cat === 'object' && cat) return cat.name;
            return dealerCategories.find((c) => (c._id || c.id) === cat)?.name;
          })
          .filter(Boolean)
          .join(", "),
        "Credit Limit": dealer.creditLimit,
        "Credit Days": dealer.creditDays,
        "Sales Target": dealer.salesTarget || "",
        "GST Number": dealer.gst || "",
        "PAN Number": dealer.pan || "",
        "Aadhar Number": dealer.aadhar || "",
        Status: dealer.isActive ? "Active" : "Inactive",
        "Total Orders": dealer.totalOrders,
        "Total Value": dealer.totalValue,
        "Created At": dealer.createdAt,
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Dealers");

      const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], { type: "application/octet-stream" });
      
      const fileName = `DealerMaster_${new Date().toISOString().slice(0, 10)}.xlsx`;
      saveAs(blob, fileName);

      // Log the download
      await downloadExcelWithLogging(
        exportData,
        fileName,
        'Dealer Master',
        'Dealer Master Export',
        'EXCEL',
        {
          filters: {
            searchText: searchText,
            recordsCount: exportData.length,
            activeDealers: exportData.filter(d => d.Status === 'Active').length,
            inactiveDealers: exportData.filter(d => d.Status === 'Inactive').length
          }
        }
      );

    } catch (error) {
      console.error('Error exporting Excel:', error);
      message.error('Failed to export Excel file');
    }
  };

  // Print dealer view content
  const printDealerDetails = () => {
    const printContent = document.getElementById("dealer-view-content");
    if (printContent) {
      const printWindow = window.open("", "", "width=800,height=600");
      printWindow.document.write(`
      <html>
        <head>
          <title>Dealer Details - ${currentDealer.code}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            .header { text-align: center; margin-bottom: 20px; }
            .section { margin-bottom: 15px; }
            .section-title { font-weight: bold; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; }
            .row { display: flex; margin-bottom: 8px; }
            .label { font-weight: bold; width: 180px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Dealer Details</h2>
            <p>Generated on: ${new Date().toLocaleDateString()}</p>
          </div>
      `);
      printWindow.document.write(printContent.innerHTML);
      printWindow.document.write("</body></html>");
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    }
  };

  return (
    <div style={{ background: "#f5f5f5", minHeight: "100vh" }}>
      <style>
        {`
          .document-upload .ant-upload-select-picture-card {
            width: 100px;
            height: 100px;
          }
          .document-upload .ant-upload-list-picture-card .ant-upload-list-item {
            width: 100px;
            height: 100px;
          }
          .document-upload .ant-upload-list-picture-card-container {
            width: 100px;
            height: 100px;
          }
        `}
      </style>
      <Card
        style={{
          marginBottom: 12,
          borderRadius: 8,
          boxShadow: "none",
          background: "#fff",
          border: "1px solid #f0f0f0",
        }}
        bodyStyle={{ padding: "14px 16px" }}
      >
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={4} style={{ margin: 0, color: "#262626", fontWeight: 600 }}>
              <TeamOutlined style={{ marginRight: 8 }} />
              Dealer Master
            </Title>
            <Text style={{ color: "#8c8c8c", fontSize: 12 }}>Manage your dealer network</Text>
          </Col>
          <Col>
            <Space>
              <RefreshButton onClick={fetchDealers} refreshing={loading} />
              <Button icon={<DownloadOutlined />} onClick={exportToExcel} style={{ borderRadius: 6 }}>
                Export
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddDealer}
                style={{ borderRadius: 6, background: "#52c41a", borderColor: "#52c41a", fontWeight: 600 }}
              >
                + Add Dealer
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Stat Cards — dashboard style with colored backgrounds */}
      <Row gutter={[8, 8]} style={{ marginBottom: 12 }}>
        <Col xs={12} sm={6}>
          <div style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", borderRadius: 8, padding: "14px 16px", color: "#fff" }}>
            <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>Total Dealers</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}><TeamOutlined style={{ marginRight: 6 }} />{dealers.length}</div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div style={{ background: "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)", borderRadius: 8, padding: "14px 16px", color: "#fff" }}>
            <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>Active</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}><CheckCircleOutlined style={{ marginRight: 6 }} />{dealers.filter(d => d.isActive).length}</div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div style={{ background: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)", borderRadius: 8, padding: "14px 16px", color: "#fff" }}>
            <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>Inactive</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}><StopOutlined style={{ marginRight: 6 }} />{dealers.filter(d => !d.isActive).length}</div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div style={{ background: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)", borderRadius: 8, padding: "14px 16px", color: "#fff" }}>
            <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>Regions</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}><EnvironmentOutlined style={{ marginRight: 6 }} />{regions.length}</div>
          </div>
        </Col>
      </Row>

      <Card
        style={{
          marginBottom: 12,
          borderRadius: 8,
          boxShadow: "none",
          border: "1px solid #f0f0f0",
        }}
        bodyStyle={{ padding: "10px 12px" }}
      >
        <Row gutter={[8, 8]} align="middle" wrap>
          <Col flex="1">
            <Input
              ref={searchInputRef}
              placeholder="Search by name, code, phone... (Ctrl+F)"
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              style={{ borderRadius: 8, width: "100%" }}
            />
          </Col>
          <Col>
            <Space wrap size={8}>
              <Select
                placeholder="Status"
                value={filters.status}
                onChange={(value) => handleFilterChange("status", value)}
                style={{ width: 120, borderRadius: 8 }}
                allowClear
              >
                <Option value={true}>Active</Option>
                <Option value={false}>Inactive</Option>
              </Select>
              <Select
                placeholder="Region"
                value={filters.region}
                onChange={(value) => handleFilterChange("region", value)}
                style={{ width: 150 }}
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {regions.map((region) => (
                  <Option
                    key={region._id || region.id}
                    value={region._id || region.id}
                  >
                    {region.name}
                  </Option>
                ))}
              </Select>
              <Select
                placeholder="Category"
                value={filters.dealerCategory}
                onChange={(value) =>
                  handleFilterChange("dealerCategory", value)
                }
                style={{ width: 150 }}
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {dealerCategories.map((cat) => (
                  <Option key={cat._id || cat.id} value={cat._id || cat.id}>
                    {cat.name}
                  </Option>
                ))}
              </Select>
              <Select
                placeholder="Dealer Type"
                value={filters.dealerType}
                onChange={(value) => handleFilterChange("dealerType", value)}
                style={{ width: 140 }}
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {dealerTypes.map((dt) => (
                  <Option key={dt._id || dt.id || dt.name} value={dt.name}>
                    {dt.name}
                  </Option>
                ))}
              </Select>
              <Select
                placeholder="Route"
                value={filters.route}
                onChange={(value) => handleFilterChange("route", value)}
                style={{ width: 140 }}
                allowClear
                showSearch
                optionFilterProp="children"
              >
                {routes.map((r) => (
                  <Option key={r._id || r.id} value={r._id || r.id}>
                    {r.name}
                  </Option>
                ))}
              </Select>
              {activeFilter && (
                <Button type="link" danger onClick={clearFilters} style={{ fontWeight: 600 }}>
                  ✕ Clear
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {dealerLoadError && (
        <Alert
          type="error"
          showIcon
          message="Dealer list could not be refreshed"
          description={`${dealerLoadError}. Showing the last successfully loaded data.`}
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        style={{ borderRadius: 8, boxShadow: "none", border: "1px solid #f0f0f0", overflow: "hidden" }}
        bodyStyle={{ padding: 0 }}
      >
        <Table
          columns={columns}
          dataSource={filteredDealers}
          rowKey="_id"
          scroll={{ x: 1000 }}
          loading={loading}
          pagination={{
            defaultPageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} dealers`,
            pageSizeOptions: ["10", "20", "50", "100"],
          }}
        />
      </Card>

      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center" }}>
            {isViewMode ? (
              <EyeOutlined style={{ marginRight: 8, color: "#1890ff" }} />
            ) : currentDealer ? (
              <EditOutlined style={{ marginRight: 8, color: "#52c41a" }} />
            ) : (
              <PlusOutlined style={{ marginRight: 8, color: "#52c41a" }} />
            )}
            {isViewMode
              ? "View Dealer"
              : currentDealer
              ? "Edit Dealer"
              : "Add New Dealer"}
          </div>
        }
        open={isModalVisible}
        onOk={isViewMode ? printDealerDetails : handleSubmit}
        onCancel={() => {
          detailRequestIdRef.current += 1;
          currentDealerRef.current = null;
          originalDealerCategoryIdsRef.current = [];
          setCurrentDealer(null);
          setLoading(false);
          clearHierarchyLoading();
          setIsModalVisible(false);
          setFormActiveTab("1");
          form.resetFields();
          setUploadedDocuments({
            panDocument: [],
            aadharDocument: [],
            gstDocument: [],
            documents: [],
          });
          // Clear search states
          setDealerCategorySearch('');
          setDealerTypeSearch('');
          setRegionSearch('');
          setRouteSearch('');
          setSalesExecutiveSearch('');
          // Clear dropdown visibility states
          setShowDealerCategoryDropdown(false);
          setShowDealerTypeDropdown(false);
          setShowRegionDropdown(false);
          setShowRouteDropdown(false);
          setShowSalesExecutiveDropdown(false);
          // Reset location state
          setSelectedLocation(null);
          setGooglePlacesInputValue('');
          setManualPredictions([]);
          setShowManualDropdown(false);
        }}
        confirmLoading={loading}
        width={1200}
        okText={isViewMode ? "Print" : currentDealer ? "Update" : "Create"}
        cancelText="Cancel"
        styles={{ body: { padding: "0" } }}
      >
        {!isViewMode ? (
          <Tabs 
            activeKey={formActiveTab}
            onChange={setFormActiveTab}
            style={{ padding: "0 24px" }}
            items={[
              {
                key: "1",
                label: "Basic Information",
                children: (
                  <Form form={form} layout="vertical">
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label="Dealer Code">
                          <Input
                            value={currentDealer?.code || "Auto-generated"}
                            readOnly
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="dealerCategory"
                          label="Dealer Category"
                          rules={[
                            {
                              required: true,
                              message: "Please select dealer category",
                            },
                          ]}
                        >
                          <SearchableDropdown
                            options={dealerCategories}
                            value={form.getFieldValue('dealerCategory')}
                            onChange={(value) => form.setFieldValue('dealerCategory', value)}
                            placeholder="Search dealer categories..."
                            searchValue={dealerCategorySearch}
                            onSearchChange={setDealerCategorySearch}
                            showDropdown={showDealerCategoryDropdown}
                            setShowDropdown={setShowDealerCategoryDropdown}
                            required
                          />
                        </Form.Item>
                      </Col>

                      <Col span={12}>
                        <Form.Item
                          name="dealerType"
                          label="Dealer Type"
                          rules={[
                            {
                              required: true,
                              message: "Please select dealer type",
                            },
                          ]}
                        >
                          <SearchableDropdown
                            options={dealerTypes.map(type => ({ ...type, _id: type.name, id: type.name }))}
                            value={form.getFieldValue('dealerType')}
                            onChange={(value) => form.setFieldValue('dealerType', value)}
                            placeholder="Search dealer types..."
                            searchValue={dealerTypeSearch}
                            onSearchChange={setDealerTypeSearch}
                            showDropdown={showDealerTypeDropdown}
                            setShowDropdown={setShowDealerTypeDropdown}
                            required
                          />
                        </Form.Item>
                      </Col>

                      <Col span={12}>
                        <Form.Item
                          name="appAccess"
                          label="Dealer App Access"
                          valuePropName="checked"
                          initialValue={false}
                          extra="Turn ON only if this dealer should be allowed to log in to the Dealer App."
                        >
                          <Switch
                            checkedChildren="Enabled"
                            unCheckedChildren="Disabled"
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Form>
                )
              },
              {
                key: "2",
                label: "Contact Information",
                children: (
                  <Form
                    form={form}
                    layout="vertical"
                  >
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          name="name"
                          label="Dealer Name"
                          rules={[
                            { required: true, message: "Please enter dealer name" },
                            {
                              min: 3,
                              message: "Name must be at least 3 characters",
                            },
                          ]}
                        >
                          <Input
                            placeholder="Enter dealer name"
                            prefix={<UserOutlined />}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="contactPerson"
                          label="Contact Person"
                          rules={[
                            {
                              required: true,
                              message: "Please enter contact person",
                            },
                          ]}
                        >
                          <Input prefix={<UserOutlined />} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="phone"
                          label="Phone Number"
                          rules={[
                            {
                              required: true,
                              message: "Please enter phone number",
                            },
                            {
                              pattern: /^[0-9]{10}$/,
                              message: "Please enter valid 10-digit phone number",
                            },
                          ]}
                        >
                          <Input
                            prefix={<PhoneOutlined />}
                            placeholder="Enter 10-digit phone number"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="email"
                          label="Email Address"
                          rules={[
                            {
                              type: "email",
                              message: "Please enter valid email address",
                            },
                          ]}
                        >
                          <Input
                            prefix={<MailOutlined />}
                            placeholder="Enter email address"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item
                          name="address"
                          label={
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span>Primary Address</span>
                              <Button
                                type="link"
                                size="small"
                                icon={<EnvironmentOutlined />}
                                onClick={() => setAddressMapPickerVisible(true)}
                                style={{ padding: 0, height: 'auto' }}
                              >
                                Pick on Map
                              </Button>
                            </div>
                          }
                          rules={[
                            {
                              validator: (_, value) => {
                                const altAddress = form.getFieldValue('altAddress');
                                if (!value && !altAddress) {
                                  return Promise.reject('Please enter Primary Address or Alternate Address — at least one is required');
                                }
                                return Promise.resolve();
                              }
                            },
                          ]}
                        >
                          <div style={{ position: 'relative' }} data-google-places-container>
                            <Input
                              ref={googlePlacesInputRef}
                              value={googlePlacesInputValue || form.getFieldValue('address')}
                              onChange={(e) => {
                                const newValue = e.target.value;
                                setGooglePlacesInputValue(newValue);
                                form.setFieldValue('address', newValue);
                                if (!newValue) {
                                  setSelectedLocation(null);
                                  setShowManualDropdown(false);
                                  setManualPredictions([]);
                                } else {
                                  // Trigger manual search
                                  handleManualSearch(newValue);
                                }
                                // Re-validate altAddress so its error clears if primary is now filled
                                setTimeout(() => form.validateFields(['altAddress']), 0);
                              }}
                              placeholder="Type address to search with Google Places..."
                              prefix={<EnvironmentOutlined />}
                              suffix={
                                isLoadingPredictions ? (
                                  <span style={{ color: '#1890ff', fontSize: '12px' }}>🔍 Searching...</span>
                                ) : googleMapsLoaded && autocompleteServiceRef.current ? (
                                  <span style={{ color: '#52c41a', fontSize: '12px' }}>✓ Ready</span>
                                ) : googleMapsLoaded ? (
                                  <span style={{ color: '#faad14', fontSize: '12px' }}>⏳ Loading...</span>
                                ) : (
                                  <span style={{ color: '#999', fontSize: '12px' }}>⏳ Maps...</span>
                                )
                              }
                            />
                            
                            {/* Manual Autocomplete Dropdown */}
                            {showManualDropdown && manualPredictions.length > 0 && (
                              <div style={{
                                position: 'absolute',
                                top: '100%',
                                left: 0,
                                right: 0,
                                zIndex: 9999,
                                backgroundColor: 'white',
                                border: '1px solid #d9d9d9',
                                borderRadius: '6px',
                                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                                maxHeight: '200px',
                                overflowY: 'auto',
                                marginTop: '4px'
                              }}>
                                {manualPredictions.map((prediction, index) => (
                                  <div
                                    key={prediction.place_id}
                                    onClick={() => handleManualPlaceSelect(prediction)}
                                    style={{
                                      padding: '8px 12px',
                                      cursor: 'pointer',
                                      borderBottom: index < manualPredictions.length - 1 ? '1px solid #f0f0f0' : 'none',
                                      fontSize: '14px',
                                      lineHeight: '1.4'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.target.style.backgroundColor = '#f5f5f5';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.target.style.backgroundColor = 'white';
                                    }}
                                  >
                                    <div style={{ fontWeight: '500', color: '#262626' }}>
                                      {prediction.structured_formatting?.main_text || prediction.description}
                                    </div>
                                    {prediction.structured_formatting?.secondary_text && (
                                      <div style={{ fontSize: '12px', color: '#8c8c8c', marginTop: '2px' }}>
                                        {prediction.structured_formatting.secondary_text}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          
                          {!googleMapsLoaded && (
                            <div style={{ fontSize: '12px', color: '#faad14', marginTop: '4px' }}>
                              ⏳ Loading Google Maps API...
                            </div>
                          )}
                          
                          {googleMapsLoaded && !autocompleteServiceRef.current && (
                            <div style={{ fontSize: '12px', color: '#1890ff', marginTop: '4px' }}>
                              🔄 Initializing autocomplete service...
                            </div>
                          )}
                          
                          {selectedLocation && (
                            <div style={{ 
                              marginTop: '8px', 
                              padding: '8px', 
                              backgroundColor: '#f6ffed', 
                              border: '1px solid #b7eb8f',
                              borderRadius: '4px',
                              fontSize: '12px'
                            }}>
                              <div><strong>📍 Location Details:</strong></div>
                              {selectedLocation.addressComponents?.street && (
                                <div>🏠 Street: {selectedLocation.addressComponents.street}</div>
                              )}
                              {selectedLocation.addressComponents?.city && (
                                <div>🏙️ City: {selectedLocation.addressComponents.city}</div>
                              )}
                              {selectedLocation.addressComponents?.state && (
                                <div>🗺️ State: {selectedLocation.addressComponents.state}</div>
                              )}
                              {selectedLocation.addressComponents?.postalCode && (
                                <div>📮 PIN: {selectedLocation.addressComponents.postalCode}</div>
                              )}
                              <div>🌐 Coordinates: {selectedLocation.coordinates.lat.toFixed(6)}, {selectedLocation.coordinates.lng.toFixed(6)}</div>
                              <div style={{ marginTop: 4 }}>
                                <a 
                                  href={`https://www.google.com/maps?q=${selectedLocation.coordinates.lat},${selectedLocation.coordinates.lng}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#1890ff', textDecoration: 'none' }}
                                >
                                  🗺️ View on Google Maps
                                </a>
                              </div>
                            </div>
                          )}
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item
                          name="altAddress"
                          label="Alternate Address"
                          rules={[
                            {
                              validator: (_, value) => {
                                const primaryAddress = form.getFieldValue('address');
                                if (!value && !primaryAddress) {
                                  return Promise.reject('Please enter Primary Address or Alternate Address — at least one is required');
                                }
                                return Promise.resolve();
                              }
                            }
                          ]}
                        >
                          <Input.TextArea
                            rows={3}
                            placeholder="Enter alternate address (optional)"
                            onChange={() => {
                              // Re-validate primary address when alt changes
                              setTimeout(() => form.validateFields(['address']), 0);
                            }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Form>
                )
              },
              {
                key: "3",
                label: "Product Permissions",
                children: (
                  <div style={{ padding: "20px 0" }}>
                    <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <h4 className="text-blue-800 font-medium mb-2">📋 How it works:</h4>
                      <ul className="text-blue-700 text-sm space-y-1">
                        <li>• New dealers start with no product permissions selected</li>
                        <li>• Select only the items this dealer should be able to access</li>
                        <li>• Changes cascade down: deselecting a brand removes its categories</li>
                        <li>• Only Level 1 extended items are shown (no deeper levels)</li>
                      </ul>
                    </div>

                    <HierarchySection
                      title="Brands"
                      emoji="🏢"
                      selectedCount={selectedBrands.length}
                      totalCount={availableBrands.length}
                      items={availableBrands}
                      selectedItems={selectedBrands}
                      onItemToggle={handleBrandSelectionChange}
                      onSelectAll={handleSelectAllBrands}
                      onDeselectAll={handleDeselectAllBrands}
                      loading={loadingBrands}
                    />

                    <HierarchySection
                      title="Categories"
                      emoji="📁"
                      selectedCount={selectedCategories.length}
                      totalCount={availableCategories.length}
                      items={availableCategories}
                      selectedItems={selectedCategories}
                      onItemToggle={handleCategorySelectionChange}
                      onSelectAll={handleSelectAllCategories}
                      onDeselectAll={handleDeselectAllCategories}
                      loading={loadingCategories}
                      groupBy="brandName"
                      setSelectedItems={(newItems) => {
                        setSelectedCategories(newItems);
                        loadSubcategories(selectedBrands, newItems);
                      }}
                    />

                    <HierarchySection
                      title="Subcategories"
                      emoji="📂"
                      selectedCount={selectedSubcategories.length}
                      totalCount={availableSubcategories.length}
                      items={availableSubcategories}
                      selectedItems={selectedSubcategories}
                      onItemToggle={handleSubcategorySelectionChange}
                      onSelectAll={handleSelectAllSubcategories}
                      onDeselectAll={handleDeselectAllSubcategories}
                      loading={loadingSubcategories}
                      groupBy="categoryName"
                      setSelectedItems={(newItems) => {
                        setSelectedSubcategories(newItems);
                        loadExtended(selectedBrands, selectedCategories, newItems);
                      }}
                    />

                    <HierarchySection
                      title="Level 1 Extended Items"
                      emoji="🔧"
                      selectedCount={selectedExtended.length}
                      totalCount={availableExtended.length}
                      items={availableExtended}
                      selectedItems={selectedExtended}
                      onItemToggle={handleExtendedSelectionChange}
                      onSelectAll={handleSelectAllExtended}
                      onDeselectAll={handleDeselectAllExtended}
                      loading={loadingExtended}
                      groupBy="subcategoryName"
                      setSelectedItems={setSelectedExtended}
                    />

                    {/* Summary */}
                    <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                      <h4 className="text-green-800 font-medium mb-2">📊 Selection Summary:</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">{selectedBrands.length}</div>
                          <div className="text-green-700">Brands</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">{selectedCategories.length}</div>
                          <div className="text-blue-700">Categories</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-purple-600">{selectedSubcategories.length}</div>
                          <div className="text-purple-700">Subcategories</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-orange-600">{selectedExtended.length}</div>
                          <div className="text-orange-700">Level 1 Items</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              },
              {
                key: "4",
                label: "Business Information",
                children: (
                  <Form
                    form={form}
                    layout="vertical"
                  >
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          name="regionId"
                          label="Region"
                          rules={[
                            { required: true, message: "Please select region" },
                          ]}
                        >
                          <SearchableDropdown
                            options={regions}
                            value={form.getFieldValue('regionId')}
                            onChange={(value) => form.setFieldValue('regionId', value)}
                            placeholder="Search regions..."
                            searchValue={regionSearch}
                            onSearchChange={setRegionSearch}
                            showDropdown={showRegionDropdown}
                            setShowDropdown={setShowRegionDropdown}
                            required
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="routeId"
                          label="Route"
                        >
                          <SearchableDropdown
                            options={routes}
                            value={form.getFieldValue('routeId')}
                            onChange={(value) => form.setFieldValue('routeId', value)}
                            placeholder="Search routes..."
                            searchValue={routeSearch}
                            onSearchChange={setRouteSearch}
                            showDropdown={showRouteDropdown}
                            setShowDropdown={setShowRouteDropdown}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="salesExecutiveId"
                          label="Sales Executive"
                          rules={[
                            {
                              required: true,
                              message: "Please select sales executive",
                            },
                          ]}
                        >
                          <SearchableDropdown
                            options={salesExecutives}
                            value={form.getFieldValue('salesExecutiveId')}
                            onChange={(value) => form.setFieldValue('salesExecutiveId', value)}
                            placeholder="Search sales executives..."
                            searchValue={salesExecutiveSearch}
                            onSearchChange={setSalesExecutiveSearch}
                            showDropdown={showSalesExecutiveDropdown}
                            setShowDropdown={setShowSalesExecutiveDropdown}
                            required
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="creditLimit"
                          label="Credit Limit (₹)"
                          rules={[
                            { required: true, message: "Please enter credit limit" },
                            {
                              validator: (_, value) => {
                                const normalized = Number(value);
                                if (
                                  value === null ||
                                  value === undefined ||
                                  value === "" ||
                                  !Number.isFinite(normalized) ||
                                  normalized <= 0
                                ) {
                                  return Promise.reject(new Error("Credit limit must be a finite number greater than zero"));
                                }
                                return Promise.resolve();
                              },
                            },
                          ]}
                        >
                          <InputNumber
                            style={{ width: "100%" }}
                            min={0.01}
                            step={1000}
                            placeholder="Enter credit limit"
                            formatter={(value) =>
                              `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                            }
                            parser={(value) => value.replace(/₹\s?|(,*)/g, "")}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="creditDaysRegular" label="Credit Days (Regular Sales)">
                          <InputNumber
                            style={{ width: "100%" }}
                            min={0}
                            placeholder="Enter credit days for regular sales"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="creditDaysCD" label="Credit Days (CD Sales)">
                          <InputNumber
                            style={{ width: "100%" }}
                            min={0}
                            placeholder="Enter credit days for CD sales"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="creditDays" label="Credit Days (Legacy)" hidden>
                          <InputNumber
                            style={{ width: "100%" }}
                            min={0}
                            placeholder="Enter credit days"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="salesTarget" label="Sales Target (₹)">
                          <InputNumber
                            style={{ width: "100%" }}
                            min={0}
                            step={1000}
                            placeholder="Enter sales target"
                            formatter={(value) =>
                              `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                            }
                            parser={(value) => value.replace(/₹\s?|(,*)/g, "")}
                          />
                        </Form.Item>
                      </Col>
                      {!currentDealer && (
                        <>
                          <Col span={24}>
                            <div style={{ background: "#f6ffed", border: "1px solid #b7eb8f", borderRadius: 6, padding: "6px 10px", marginBottom: 8, fontSize: 12, color: "#389e0d" }}>
                              Opening Balance (only for go-live migration): enter the amount already
                              outstanding with this dealer. Choose <b>Dr</b> if the dealer owes you,
                              or <b>Cr</b> if you owe the dealer (advance).
                            </div>
                          </Col>
                          <Col span={8}>
                            <Form.Item name="openingBalance" label="Opening Balance (₹)">
                              <InputNumber
                                style={{ width: "100%" }}
                                min={0}
                                step={100}
                                placeholder="0"
                                formatter={(value) =>
                                  `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                                }
                                parser={(value) => value.replace(/₹\s?|(,*)/g, "")}
                              />
                            </Form.Item>
                          </Col>
                          <Col span={8}>
                            <Form.Item name="openingBalanceType" label="Type" initialValue="Dr">
                              <Select>
                                <Select.Option value="Dr">Dr — Dealer owes us</Select.Option>
                                <Select.Option value="Cr">Cr — We owe dealer</Select.Option>
                              </Select>
                            </Form.Item>
                          </Col>
                          <Col span={8}>
                            <Form.Item name="openingBalanceDate" label="As on date">
                              <DatePicker style={{ width: "100%" }} format="DD-MM-YYYY" />
                            </Form.Item>
                          </Col>
                        </>
                      )}
                      {currentDealer && currentDealer.openingBalance > 0 && (
                        <>
                          <Col span={24}>
                            <div style={{ background: "#f0f5ff", border: "1px solid #adc6ff", borderRadius: 6, padding: "8px 12px", marginBottom: 8 }}>
                              <Text strong style={{ fontSize: 12, color: "#1d39c4" }}>Opening Balance</Text>
                              <div style={{ marginTop: 4, fontSize: 14 }}>
                                <Text strong>₹{currentDealer.openingBalance?.toLocaleString("en-IN")}</Text>
                                <Tag color={currentDealer.openingBalanceType === "Dr" ? "red" : "green"} style={{ marginLeft: 8 }}>
                                  {currentDealer.openingBalanceType === "Dr" ? "Dr — Dealer owes us" : "Cr — We owe dealer"}
                                </Tag>
                                {currentDealer.openingBalanceDate && (
                                  <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                                    as on {new Date(currentDealer.openingBalanceDate).toLocaleDateString("en-IN")}
                                  </Text>
                                )}
                              </div>
                            </div>
                          </Col>
                        </>
                      )}
                      <Col span={12}>
                        <Form.Item
                          name="gst"
                          label="GST Number"
                          rules={[
                            {
                              pattern:
                                /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
                              message: "Please enter valid GST number",
                            },
                          ]}
                        >
                          <Input
                            placeholder="Enter GST number"
                            style={{ textTransform: "uppercase" }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="pan"
                          label="PAN Number"
                          rules={[
                            {
                              pattern: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                              message: "Please enter valid PAN number",
                            },
                          ]}
                        >
                          <Input
                            placeholder="Enter PAN number"
                            style={{ textTransform: "uppercase" }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="aadhar"
                          label="Aadhar Number"
                          rules={[
                            {
                              pattern: /^[0-9]{12}$/,
                              message: "Please enter valid 12-digit Aadhar number",
                            },
                          ]}
                        >
                          <Input placeholder="Enter 12-digit Aadhar number" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Form>
                )
              },
              {
                key: "5",
                label: "Images",
                children: (
                  <div style={{ padding: "20px 0" }}>
                    <Row gutter={[16, 16]}>
                      <Col span={24}>
                        <div>
                          <Text
                            strong
                            style={{ display: "block", marginBottom: 8 }}
                          >
                            Profile Image
                          </Text>
                          {currentDealer?.image ? (
                            <div style={{ marginTop: 8 }}>
                              <Image
                                src={
                                  currentDealer.image.startsWith("http")
                                    ? currentDealer.image
                                    : (() => {
                                        // Get API base URL and remove /api to get server root
                                        const apiBase = apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api';
                                        const serverBase = apiBase.replace('/api', '');
                                        return `${serverBase}${currentDealer.image}`;
                                      })()
                                }
                                alt="Profile Image"
                                style={{
                                  width: "200px",
                                  height: "200px",
                                  objectFit: "cover",
                                  borderRadius: "8px",
                                  border: "1px solid #d9d9d9",
                                }}
                                preview={{
                                  mask: "Preview",
                                }}
                              />
                            </div>
                          ) : (
                            <Text type="secondary">No profile image uploaded</Text>
                          )}
                        </div>
                      </Col>
                    </Row>
                  </div>
                )
              },
              {
                key: "6",
                label: "Documents",
                children: (
                  <div style={{ padding: "20px 0" }}>
                    <Row gutter={[16, 16]}>
                      <Col span={12}>
                        <div>
                          <Text
                            strong
                            style={{ display: "block", marginBottom: 8 }}
                          >
                            PAN Document
                          </Text>
                          <Upload
                            {...getDocumentUploadProps("panDocument", false)}
                            accept=".pdf,.jpg,.jpeg,.png"
                            listType="picture-card"
                            className="document-upload"
                          >
                            {uploadedDocuments.panDocument.length === 0 && (
                              <div>
                                <UploadOutlined />
                                <div style={{ marginTop: 8 }}>Upload PAN</div>
                              </div>
                            )}
                          </Upload>
                        </div>
                      </Col>
                      <Col span={12}>
                        <div>
                          <Text
                            strong
                            style={{ display: "block", marginBottom: 8 }}
                          >
                            Aadhar Document
                          </Text>
                          <Upload
                            {...getDocumentUploadProps("aadharDocument", false)}
                            accept=".pdf,.jpg,.jpeg,.png"
                            listType="picture-card"
                            className="document-upload"
                          >
                            {uploadedDocuments.aadharDocument.length === 0 && (
                              <div>
                                <UploadOutlined />
                                <div style={{ marginTop: 8 }}>Upload Aadhar</div>
                              </div>
                            )}
                          </Upload>
                        </div>
                      </Col>
                      <Col span={12}>
                        <div>
                          <Text
                            strong
                            style={{ display: "block", marginBottom: 8 }}
                          >
                            GST Document
                          </Text>
                          <Upload
                            {...getDocumentUploadProps("gstDocument", false)}
                            accept=".pdf,.jpg,.jpeg,.png"
                            listType="picture-card"
                            className="document-upload"
                          >
                            {uploadedDocuments.gstDocument.length === 0 && (
                              <div>
                                <UploadOutlined />
                                <div style={{ marginTop: 8 }}>Upload GST</div>
                              </div>
                            )}
                          </Upload>
                        </div>
                      </Col>
                      <Col span={12}>
                        <div>
                          <Text
                            strong
                            style={{ display: "block", marginBottom: 8 }}
                          >
                            Other Documents
                          </Text>
                          <Upload
                            {...getDocumentUploadProps("documents", true)}
                            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                            listType="picture-card"
                            className="document-upload"
                          >
                            <div>
                              <UploadOutlined />
                              <div style={{ marginTop: 8 }}>Upload Files</div>
                            </div>
                          </Upload>
                        </div>
                      </Col>
                    </Row>
                  </div>
                )
              },
              {
                key: "7",
                label: "Extra Discounts",
                children: (
                  <div style={{ padding: "20px 0" }}>
                    <Row gutter={[16, 16]}>
                      <Col span={24}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                          <div>
                            <Title level={5} style={{ margin: 0 }}>Dealer-Specific Extra Discounts</Title>
                            <Text type="secondary">Add extra discounts on top of global discounts for this dealer</Text>
                          </div>
                          <Button 
                            type="primary" 
                            icon={<PlusOutlined />}
                            onClick={async () => {
                              const loaded = await loadAvailableDiscountTargets();
                              if (loaded) {
                                setShowAddDiscountModal(true);
                              }
                            }}
                          >
                            Add Extra Discount
                          </Button>
                        </div>
                      </Col>

                      {/* Extra Discounts List */}
                      <Col span={24}>
                        {extraDiscounts.length > 0 ? (
                          <div className="space-y-3">
                            {extraDiscounts.map((discount, index) => (
                              <Card 
                                key={discount.id || discount._id || index}
                                size="small"
                                style={{ 
                                  border: '1px solid #d9d9d9',
                                  borderRadius: '8px',
                                  backgroundColor: discount.isActive === false ? '#f5f5f5' : '#ffffff'
                                }}
                              >
                                <Row align="middle" justify="space-between">
                                  <Col span={18}>
                                    <div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                        <Tag color={
                                          discount.targetType === 'brand' ? 'purple' :
                                          discount.targetType === 'category' ? 'blue' :
                                          discount.targetType === 'subcategory' ? 'green' :
                                          discount.targetType === 'extendedSubcategory' ? 'orange' :
                                          'red'
                                        }>
                                          {discount.targetType.toUpperCase()}
                                        </Tag>
                                        <Text strong>{discount.targetName}</Text>
                                        <Tag color="gold">{discount.discountPercentage}% Extra</Tag>
                                      </div>
                                      {discount.description && (
                                        <Text type="secondary" style={{ fontSize: '12px' }}>
                                          {discount.description}
                                        </Text>
                                      )}
                                    </div>
                                  </Col>
                                  <Col span={6} style={{ textAlign: 'right' }}>
                                    <Button 
                                      type="text" 
                                      danger 
                                      icon={<DeleteOutlined />}
                                      onClick={() => handleRemoveExtraDiscount(discount.id || discount._id)}
                                      size="small"
                                    >
                                      Remove
                                    </Button>
                                  </Col>
                                </Row>
                              </Card>
                            ))}
                          </div>
                        ) : (
                          <div style={{ 
                            textAlign: 'center', 
                            padding: '40px 20px',
                            border: '2px dashed #d9d9d9',
                            borderRadius: '8px',
                            backgroundColor: '#fafafa'
                          }}>
                            <DollarOutlined style={{ fontSize: '48px', color: '#d9d9d9', marginBottom: 16 }} />
                            <div>
                              <Text type="secondary" style={{ fontSize: '16px' }}>No extra discounts added</Text>
                              <br />
                              <Text type="secondary">Click "Add Extra Discount" to give this dealer special pricing</Text>
                            </div>
                          </div>
                        )}
                      </Col>

                      {/* Hierarchy Conflict Warning */}
                      <Col span={24}>
                        <div style={{ 
                          padding: '12px 16px',
                          backgroundColor: '#fff7e6',
                          border: '1px solid #ffd591',
                          borderRadius: '6px',
                          marginTop: 16
                        }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                            <span style={{ color: '#fa8c16', fontSize: '16px' }}>⚠️</span>
                            <div>
                              <Text strong style={{ color: '#d46b08' }}>Hierarchy Rules:</Text>
                              <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#ad6800' }}>
                                <li>If you select a <strong>Brand</strong>, you cannot select its categories, subcategories, or products</li>
                                <li>If you select a <strong>Category</strong>, you cannot select its subcategories or products</li>
                                <li>If you select a <strong>Subcategory</strong>, you cannot select its products</li>
                                <li>Parent discounts automatically apply to all children</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </Col>
                    </Row>
                  </div>
                )
              }
            ]}
          />
        ) : (
          <div id="dealer-view-content" style={{ padding: "24px" }}>
            {/* View mode content */}
            <Row gutter={[16, 16]}>
              <Col span={24}>
                <Title level={4}>Dealer Information</Title>
                <Divider />
              </Col>
              <Col span={12}>
                <Text strong>Dealer Code: </Text>
                <Text>{currentDealer?.code}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Dealer Name: </Text>
                <Text>{currentDealer?.name}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Contact Person: </Text>
                <Text>{currentDealer?.contactPerson}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Phone: </Text>
                <Text>{currentDealer?.phone}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Email: </Text>
                <Text>{currentDealer?.email || "N/A"}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Dealer Type: </Text>
                <Text>{currentDealer?.dealerType}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Dealer Category: </Text>
                <Text>
                  {currentDealer?.dealerCategory?.map(cat => typeof cat === 'object' ? cat.name : cat).join(', ') || 'N/A'}
                </Text>
              </Col>
              <Col span={12}>
                <Text strong>Region: </Text>
                <Text>
                  {currentDealer?.regionId
                    ? (typeof currentDealer.regionId === 'object' ? currentDealer.regionId.name : regions.find(r => (r._id || r.id) === currentDealer.regionId)?.name || currentDealer.regionId)
                    : 'N/A'}
                </Text>
              </Col>
              <Col span={12}>
                <Text strong>Route: </Text>
                <Text>
                  {currentDealer?.routeId
                    ? (typeof currentDealer.routeId === 'object' ? currentDealer.routeId.name : routes.find(r => (r._id || r.id) === currentDealer.routeId)?.name || currentDealer.routeId)
                    : 'N/A'}
                </Text>
              </Col>
              <Col span={12}>
                <Text strong>Sales Executive: </Text>
                <Text>
                  {currentDealer?.salesExecutiveId
                    ? (typeof currentDealer.salesExecutiveId === 'object' ? currentDealer.salesExecutiveId.name : salesExecutives.find(se => (se._id || se.id) === currentDealer.salesExecutiveId)?.name || currentDealer.salesExecutiveId)
                    : 'N/A'}
                </Text>
              </Col>
              <Col span={24}>
                <Text strong>Address: </Text>
                <Text>{currentDealer?.address}</Text>
                {currentDealer?.location && currentDealer.location.coordinates && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ 
                      padding: '8px 12px', 
                      backgroundColor: '#f0f9ff', 
                      border: '1px solid #0ea5e9', 
                      borderRadius: '6px',
                      fontSize: '12px'
                    }}>
                      <div><strong>📍 Location Details:</strong></div>
                      {currentDealer.location.addressComponents?.city && (
                        <div>🏙️ City: {currentDealer.location.addressComponents.city}</div>
                      )}
                      {currentDealer.location.addressComponents?.state && (
                        <div>🗺️ State: {currentDealer.location.addressComponents.state}</div>
                      )}
                      {currentDealer.location.addressComponents?.postalCode && (
                        <div>📮 PIN: {currentDealer.location.addressComponents.postalCode}</div>
                      )}
                      <div>🌐 Coordinates: {currentDealer.location.coordinates.lat.toFixed(6)}, {currentDealer.location.coordinates.lng.toFixed(6)}</div>
                      <div style={{ marginTop: 4 }}>
                        <a 
                          href={`https://www.google.com/maps?q=${currentDealer.location.coordinates.lat},${currentDealer.location.coordinates.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#1890ff', textDecoration: 'none' }}
                        >
                          🗺️ View on Google Maps
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </Col>
              {currentDealer?.altAddress && (
                <Col span={24}>
                  <Text strong>Alternate Address: </Text>
                  <Text>{currentDealer?.altAddress}</Text>
                </Col>
              )}

              {/* Product Hierarchy Permissions Section */}
              <Col span={24}>
                <Divider />
                <Title level={5}>Product Permissions</Title>
              </Col>

              {/* Allowed Brands */}
              {currentDealer?.allowedBrands && currentDealer.allowedBrands.length > 0 && (
                <Col span={24}>
                  <Text strong>Allowed Brands ({currentDealer.allowedBrands.length}): </Text>
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      {currentDealer.allowedBrands.map((brand, index) => {
                        const brandName = typeof brand === 'object' ? brand.name : brand;
                        return (
                          <Tag key={index} color="purple" style={{ marginBottom: 4 }}>
                            🏢 {brandName}
                          </Tag>
                        );
                      })}
                    </Space>
                  </div>
                </Col>
              )}

              {/* Allowed Categories */}
              {currentDealer?.allowedCategories && currentDealer.allowedCategories.length > 0 && (
                <Col span={24}>
                  <Text strong>Allowed Categories ({currentDealer.allowedCategories.length}): </Text>
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      {currentDealer.allowedCategories.map((category, index) => {
                        const categoryName = typeof category === 'object' ? category.name : category;
                        return (
                          <Tag key={index} color="blue" style={{ marginBottom: 4 }}>
                            📁 {categoryName}
                          </Tag>
                        );
                      })}
                    </Space>
                  </div>
                </Col>
              )}

              {/* Allowed Subcategories */}
              {currentDealer?.allowedSubcategories && currentDealer.allowedSubcategories.length > 0 && (
                <Col span={24}>
                  <Text strong>Allowed Subcategories ({currentDealer.allowedSubcategories.length}): </Text>
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      {currentDealer.allowedSubcategories.map((subcategory, index) => {
                        const subcategoryName = typeof subcategory === 'object' ? subcategory.name : subcategory;
                        return (
                          <Tag key={index} color="green" style={{ marginBottom: 4 }}>
                            📂 {subcategoryName}
                          </Tag>
                        );
                      })}
                    </Space>
                  </div>
                </Col>
              )}

              {/* Allowed Level 1 Extended Items */}
              {currentDealer?.allowedExtendedSubcategories && currentDealer.allowedExtendedSubcategories.length > 0 && (
                <Col span={24}>
                  <Text strong>Allowed Level 1 Extended Items ({currentDealer.allowedExtendedSubcategories.length}): </Text>
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      {currentDealer.allowedExtendedSubcategories.map((extended, index) => {
                        const extendedName = typeof extended === 'object' ? extended.name : extended;
                        const level = typeof extended === 'object' ? extended.level : 1;
                        return (
                          <Tag key={index} color="orange" style={{ marginBottom: 4 }}>
                            🔧 L{level} {extendedName}
                          </Tag>
                        );
                      })}
                    </Space>
                  </div>
                </Col>
              )}

              {/* Summary */}
              {(currentDealer?.allowedBrands?.length > 0 || 
                currentDealer?.allowedCategories?.length > 0 || 
                currentDealer?.allowedSubcategories?.length > 0 || 
                currentDealer?.allowedExtendedSubcategories?.length > 0) && (
                <Col span={24}>
                  <div style={{ 
                    marginTop: 16, 
                    padding: 12, 
                    backgroundColor: '#f0f9ff', 
                    border: '1px solid #0ea5e9', 
                    borderRadius: 6 
                  }}>
                    <Text strong style={{ color: '#0369a1' }}>
                      📊 Permission Summary: 
                    </Text>
                    <div style={{ marginTop: 8, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                      <span>🏢 {currentDealer?.allowedBrands?.length || 0} Brands</span>
                      <span>📁 {currentDealer?.allowedCategories?.length || 0} Categories</span>
                      <span>📂 {currentDealer?.allowedSubcategories?.length || 0} Subcategories</span>
                      <span>🔧 {currentDealer?.allowedExtendedSubcategories?.length || 0} Level 1 Items</span>
                    </div>
                  </div>
                </Col>
              )}

              <Col span={24}>
                <Divider />
                <Title level={5}>Business Information</Title>
              </Col>
              <Col span={12}>
                <Text strong>Credit Limit: </Text>
                <Text>₹{currentDealer?.creditLimit?.toLocaleString()}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Credit Days (Regular Sales): </Text>
                <Text>{currentDealer?.creditDaysRegular || 0} days</Text>
              </Col>
              <Col span={12}>
                <Text strong>Credit Days (CD Sales): </Text>
                <Text>{currentDealer?.creditDaysCD || 0} days</Text>
              </Col>
              <Col span={12}>
                <Text strong>Sales Target: </Text>
                <Text>₹{currentDealer?.salesTarget?.toLocaleString() || "N/A"}</Text>
              </Col>
              <Col span={12}>
                <Text strong>GST Number: </Text>
                <Text>{currentDealer?.gst || "N/A"}</Text>
              </Col>
              <Col span={12}>
                <Text strong>PAN Number: </Text>
                <Text>{currentDealer?.pan || "N/A"}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Aadhar Number: </Text>
                <Text>{currentDealer?.aadhar || "N/A"}</Text>
              </Col>
              <Col span={12}>
                <Text strong>Status: </Text>
                <Badge
                  status={currentDealer?.isActive ? "success" : "error"}
                  text={currentDealer?.isActive ? "Active" : "Inactive"}
                />
              </Col>
              {currentDealer?.openingBalance > 0 && (
                <Col span={12}>
                  <Text strong>Opening Balance: </Text>
                  <Text>₹{currentDealer.openingBalance.toLocaleString('en-IN')} ({currentDealer.openingBalanceType || 'Dr'})</Text>
                </Col>
              )}

              {/* Profile Image Section */}
              {currentDealer?.image && (
                <Col span={24}>
                  <Divider />
                  <Title level={5}>Profile Image</Title>
                  <div style={{ marginTop: 8 }}>
                    <Image
                      src={
                        currentDealer.image.startsWith("http")
                          ? currentDealer.image
                          : (() => {
                              // Get API base URL and remove /api to get server root
                              const apiBase = apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api';
                              const serverBase = apiBase.replace('/api', '');
                              return `${serverBase}${currentDealer.image}`;
                            })()
                      }
                      alt="Profile Image"
                      style={{
                        width: "200px",
                        height: "200px",
                        objectFit: "cover",
                        borderRadius: "8px",
                        border: "1px solid #d9d9d9",
                      }}
                      preview={{
                        mask: "Preview",
                      }}
                    />
                  </div>
                </Col>
              )}

              {/* Documents Section */}
              <Col span={24}>
                <Divider />
                <Title level={5}>Documents</Title>
              </Col>

              {/* PAN Document */}
              {currentDealer?.panDocument &&
                currentDealer.panDocument.length > 0 && (
                  <Col span={12}>
                    <Text strong>PAN Document: </Text>
                    <div style={{ marginTop: 8 }}>
                      {currentDealer.panDocument.map((doc, index) => (
                        <div key={index} style={{ marginBottom: 4 }}>
                          <Button
                            type="link"
                            icon={getFileIcon(doc)}
                            onClick={() => handlePreview(doc)}
                            style={{ padding: 0 }}
                          >
                            {doc.name}
                          </Button>
                          <Button
                            type="link"
                            icon={<DownloadOutlined />}
                            onClick={() => handleDownload(doc)}
                            size="small"
                          />
                        </div>
                      ))}
                    </div>
                  </Col>
                )}

              {/* Aadhar Document */}
              {currentDealer?.aadharDocument &&
                currentDealer.aadharDocument.length > 0 && (
                  <Col span={12}>
                    <Text strong>Aadhar Document: </Text>
                    <div style={{ marginTop: 8 }}>
                      {currentDealer.aadharDocument.map((doc, index) => (
                        <div key={index} style={{ marginBottom: 4 }}>
                          <Button
                            type="link"
                            icon={getFileIcon(doc)}
                            onClick={() => handlePreview(doc)}
                            style={{ padding: 0 }}
                          >
                            {doc.name}
                          </Button>
                          <Button
                            type="link"
                            icon={<DownloadOutlined />}
                            onClick={() => handleDownload(doc)}
                            size="small"
                          />
                        </div>
                      ))}
                    </div>
                  </Col>
                )}

              {/* GST Document */}
              {currentDealer?.gstDocument &&
                currentDealer.gstDocument.length > 0 && (
                  <Col span={12}>
                    <Text strong>GST Document: </Text>
                    <div style={{ marginTop: 8 }}>
                      {currentDealer.gstDocument.map((doc, index) => (
                        <div key={index} style={{ marginBottom: 4 }}>
                          <Button
                            type="link"
                            icon={getFileIcon(doc)}
                            onClick={() => handlePreview(doc)}
                            style={{ padding: 0 }}
                          >
                            {doc.name}
                          </Button>
                          <Button
                            type="link"
                            icon={<DownloadOutlined />}
                            onClick={() => handleDownload(doc)}
                            size="small"
                          />
                        </div>
                      ))}
                    </div>
                  </Col>
                )}

              {/* Other Documents */}
              {currentDealer?.documents &&
                currentDealer.documents.length > 0 && (
                  <Col span={24}>
                    <Text strong>Other Documents: </Text>
                    <div style={{ marginTop: 8 }}>
                      <Row gutter={[8, 8]}>
                        {currentDealer.documents.map((doc, index) => (
                          <Col key={index} span={12}>
                            <div style={{ marginBottom: 4 }}>
                              <Button
                                type="link"
                                icon={getFileIcon(doc)}
                                onClick={() => handlePreview(doc)}
                                style={{ padding: 0 }}
                              >
                                {doc.name}
                              </Button>
                              <Button
                                type="link"
                                icon={<DownloadOutlined />}
                                onClick={() => handleDownload(doc)}
                                size="small"
                              />
                            </div>
                          </Col>
                        ))}
                      </Row>
                    </div>
                  </Col>
                )}

              {/* Extra Discounts Section */}
              {currentDealer?.extraDiscounts && currentDealer.extraDiscounts.length > 0 && (
                <>
                  <Col span={24}>
                    <Divider />
                    <Title level={5}>Extra Discounts</Title>
                  </Col>
                  <Col span={24}>
                    <div style={{ marginTop: 8 }}>
                      <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        {currentDealer.extraDiscounts.map((discount, index) => (
                          <Card 
                            key={discount.id || discount._id || index}
                            size="small"
                            style={{ 
                              border: '1px solid #d9d9d9',
                              borderRadius: '8px',
                              backgroundColor: discount.isActive === false ? '#f5f5f5' : '#ffffff'
                            }}
                          >
                            <Row align="middle" justify="space-between">
                              <Col span={20}>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                    <Tag color={
                                      discount.targetType === 'brand' ? 'purple' :
                                      discount.targetType === 'category' ? 'blue' :
                                      discount.targetType === 'subcategory' ? 'green' :
                                      discount.targetType === 'extendedSubcategory' ? 'orange' :
                                      'red'
                                    }>
                                      {discount.targetType?.toUpperCase() || 'UNKNOWN'}
                                    </Tag>
                                    <Text strong style={{ fontSize: '14px' }}>
                                      {discount.targetName || 'Unknown Target'}
                                    </Text>
                                    <Tag color="gold" style={{ marginLeft: 'auto' }}>
                                      +{discount.discountPercentage || 0}% Extra
                                    </Tag>
                                  </div>
                                  {discount.description && (
                                    <Text type="secondary" style={{ fontSize: '12px', display: 'block' }}>
                                      📝 {discount.description}
                                    </Text>
                                  )}
                                  <div style={{ marginTop: 4, fontSize: '11px', color: '#8c8c8c' }}>
                                    <span>🆔 Target ID: {discount.targetId || 'N/A'}</span>
                                    {discount.createdAt && (
                                      <span style={{ marginLeft: 12 }}>
                                        📅 Added: {new Date(discount.createdAt).toLocaleDateString()}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </Col>
                              <Col span={4} style={{ textAlign: 'right' }}>
                                <Badge
                                  status={discount.isActive !== false ? "success" : "error"}
                                  text={discount.isActive !== false ? "Active" : "Inactive"}
                                />
                              </Col>
                            </Row>
                          </Card>
                        ))}
                      </Space>
                    </div>
                  </Col>
                  
                  {/* Extra Discounts Summary */}
                  <Col span={24}>
                    <div style={{ 
                      marginTop: 16, 
                      padding: 12, 
                      backgroundColor: '#fff7e6', 
                      border: '1px solid #ffa940', 
                      borderRadius: 6 
                    }}>
                      <Text strong style={{ color: '#d46b08' }}>
                        💰 Extra Discounts Summary: 
                      </Text>
                      <div style={{ marginTop: 8, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                        <span>📊 Total: {currentDealer.extraDiscounts.length} discounts</span>
                        <span>✅ Active: {currentDealer.extraDiscounts.filter(d => d.isActive !== false).length}</span>
                        <span>❌ Inactive: {currentDealer.extraDiscounts.filter(d => d.isActive === false).length}</span>
                        <span>📈 Avg: {currentDealer.extraDiscounts.length > 0 ? 
                          (currentDealer.extraDiscounts.reduce((sum, d) => sum + (d.discountPercentage || 0), 0) / currentDealer.extraDiscounts.length).toFixed(2) 
                          : 0}% extra discount</span>
                      </div>
                    </div>
                  </Col>
                </>
              )}
            </Row>
          </div>
        )}
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        title="Document Preview"
        open={documentPreviewVisible}
        onCancel={() => setDocumentPreviewVisible(false)}
        footer={[
          <Button
            key="download"
            onClick={() => handleDownload(currentDocument)}
          >
            Download
          </Button>,
          <Button key="close" onClick={() => setDocumentPreviewVisible(false)}>
            Close
          </Button>,
        ]}
        width={800}
      >
        {currentDocument && (
          <div style={{ textAlign: "center" }}>
            {currentDocument.type?.startsWith("image/") ? (
              <Image
                src={currentDocument.url}
                alt={currentDocument.name}
                style={{ maxWidth: "100%", maxHeight: "500px" }}
              />
            ) : (
              <div>
                <div style={{ fontSize: "48px", marginBottom: "16px" }}>
                  {getFileIcon(currentDocument)}
                </div>
                <Text strong>{currentDocument.name}</Text>
                <br />
                <Text type="secondary">
                  {formatFileSize(currentDocument.size)}
                </Text>
                <br />
                <Text type="secondary">
                  Click download to view this document
                </Text>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add Extra Discount Modal */}
      <Modal
        title="Add Extra Discount"
        open={showAddDiscountModal}
        onOk={handleAddExtraDiscount}
        onCancel={() => {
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
        width={600}
        okText="Add Discount"
        cancelText="Cancel"
      >
        <div style={{ padding: '16px 0' }}>
          <Row gutter={[16, 16]}>
            {/* Target Type Selection */}
            <Col span={24}>
              <div style={{ marginBottom: 16 }}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Target Type *
                </Text>
                <Select
                  placeholder="Choose what to apply discount to"
                  value={discountTargetType}
                  onChange={(value) => {
                    setDiscountTargetType(value);
                    setDiscountTargetId('');
                    setDiscountTargetName('');
                  }}
                  style={{ width: '100%' }}
                >
                  <Option value="brand">Brand (applies to all products of brand)</Option>
                  <Option value="category">Category (applies to all products in category)</Option>
                  <Option value="subcategory">Subcategory (applies to all products in subcategory)</Option>
                  <Option value="extendedSubcategory">Extended Level 1 (applies to all products in level)</Option>
                  <Option value="product">Specific Product</Option>
                </Select>
              </div>
            </Col>

            {/* Target Selection based on type */}
            {discountTargetType === 'brand' && (
              <Col span={24}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Brand *
                </Text>
                <SearchableDropdown
                  options={getFilteredDiscountTargets('brand')}
                  value={discountTargetId}
                  onChange={(value) => {
                    const brand = availableDiscountBrands.find(b => b._id === value);
                    handleDiscountTargetSelect('brand', value, brand?.name || '');
                  }}
                  placeholder="Search brands..."
                  searchValue={discountBrandSearch}
                  onSearchChange={setDiscountBrandSearch}
                  showDropdown={showDiscountBrandDropdown}
                  setShowDropdown={setShowDiscountBrandDropdown}
                />
              </Col>
            )}

            {discountTargetType === 'category' && (
              <Col span={24}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Category *
                </Text>
                <SearchableDropdown
                  options={getFilteredDiscountTargets('category')}
                  value={discountTargetId}
                  onChange={(value) => {
                    const category = availableDiscountCategories.find(c => c._id === value);
                    handleDiscountTargetSelect('category', value, category?.name || '');
                  }}
                  placeholder="Search categories..."
                  searchValue={discountCategorySearch}
                  onSearchChange={setDiscountCategorySearch}
                  showDropdown={showDiscountCategoryDropdown}
                  setShowDropdown={setShowDiscountCategoryDropdown}
                />
              </Col>
            )}

            {discountTargetType === 'subcategory' && (
              <Col span={24}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Subcategory *
                </Text>
                <SearchableDropdown
                  options={getFilteredDiscountTargets('subcategory')}
                  value={discountTargetId}
                  onChange={(value) => {
                    const subcategory = availableDiscountSubcategories.find(s => s._id === value);
                    handleDiscountTargetSelect('subcategory', value, subcategory?.name || '');
                  }}
                  placeholder="Search subcategories..."
                  searchValue={discountSubcategorySearch}
                  onSearchChange={setDiscountSubcategorySearch}
                  showDropdown={showDiscountSubcategoryDropdown}
                  setShowDropdown={setShowDiscountSubcategoryDropdown}
                />
              </Col>
            )}

            {discountTargetType === 'extendedSubcategory' && (
              <Col span={24}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Extended Level 1 *
                </Text>
                <div className="relative searchable-dropdown">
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
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                  </div>
                  
                  {showDiscountExtendedDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const filteredOptions = getFilteredDiscountTargets('extendedSubcategory').filter(option =>
                          option.name?.toLowerCase().includes(discountExtendedSearch.toLowerCase())
                        );

                        return filteredOptions.length > 0 ? (
                          filteredOptions.map(option => (
                            <button
                              key={option._id}
                              type="button"
                              onClick={() => {
                                handleDiscountTargetSelect('extendedSubcategory', option._id, option.name);
                                setShowDiscountExtendedDropdown(false);
                              }}
                              className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="font-medium text-gray-900">{option.name}</div>
                                  {option.description && (
                                    <div className="text-sm text-gray-500">{option.description}</div>
                                  )}
                                  <div className="text-xs text-blue-600">Level {option.level}</div>
                                </div>
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-gray-500 text-center">
                            No extended subcategories found
                            <div className="text-xs mt-1">
                              Available: {getFilteredDiscountTargets('extendedSubcategory').length} items
                            </div>
                          </div>
                        );
                      })()}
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
                          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    </div>
                  )}
                </div>
              </Col>
            )}

            {discountTargetType === 'product' && (
              <Col span={24}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Select Product *
                </Text>
                <div className="relative searchable-dropdown">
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
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                  </div>
                  
                  {showDiscountProductDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const filteredOptions = getFilteredDiscountTargets('product').filter(option =>
                          matchesProductSearch(option, discountProductSearch)
                        );

                        return filteredOptions.length > 0 ? (
                          filteredOptions.map(option => (
                            <button
                              key={option._id}
                              type="button"
                              onClick={() => {
                                handleDiscountTargetSelect('product', option._id, option.itemName);
                                setShowDiscountProductDropdown(false);
                              }}
                              className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="font-medium text-gray-900">{option.itemName}</div>
                                  {option.productCode && (
                                    <div className="text-sm text-gray-500">Code: {option.productCode}</div>
                                  )}
                                  {option.description && (
                                    <div className="text-xs text-gray-500">{option.description}</div>
                                  )}
                                </div>
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-gray-500 text-center">
                            No products found
                            <div className="text-xs mt-1">
                              Available: {getFilteredDiscountTargets('product').length} items
                            </div>
                          </div>
                        );
                      })()}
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
                          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    </div>
                  )}
                </div>
              </Col>
            )}

            {/* Discount Percentage */}
            <Col span={12}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Extra Discount Percentage *
              </Text>
              <InputNumber
                placeholder="0.00"
                value={discountPercentage}
                onChange={setDiscountPercentage}
                min={0}
                max={100}
                step={0.01}
                style={{ width: '100%' }}
                addonAfter="%"
              />
            </Col>

            {/* Description */}
            <Col span={24}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Description (Optional)
              </Text>
              <Input.TextArea
                placeholder="Add a note about this discount..."
                value={discountDescription}
                onChange={(e) => setDiscountDescription(e.target.value)}
                rows={2}
              />
            </Col>

            {/* Preview */}
            {discountTargetName && discountPercentage && (
              <Col span={24}>
                <div style={{ 
                  padding: '12px 16px',
                  backgroundColor: '#f6ffed',
                  border: '1px solid #b7eb8f',
                  borderRadius: '6px',
                  marginTop: 8
                }}>
                  <Text strong style={{ color: '#52c41a' }}>Preview: </Text>
                  <Text>
                    <Tag color={
                      discountTargetType === 'brand' ? 'purple' :
                      discountTargetType === 'category' ? 'blue' :
                      discountTargetType === 'subcategory' ? 'green' :
                      discountTargetType === 'extendedSubcategory' ? 'orange' :
                      'red'
                    }>
                      {discountTargetType.toUpperCase()}
                    </Tag>
                    <strong>{discountTargetName}</strong> will get an extra <strong>{discountPercentage}%</strong> discount
                  </Text>
                </div>
              </Col>
            )}
          </Row>
        </div>
      </Modal>

      {/* Map Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <EnvironmentOutlined style={{ color: '#EF7F1B' }} />
            <span>{selectedDealerForMap?.name} - Location</span>
          </div>
        }
        open={mapModalVisible}
        onCancel={() => {
          setMapModalVisible(false);
          setSelectedDealerForMap(null);
        }}
        footer={null}
        width={900}
        style={{ top: 20 }}
      >
        {selectedDealerForMap && (
          <div>
            {/* Dealer Info */}
            <div style={{ 
              marginBottom: 16, 
              padding: 12, 
              backgroundColor: '#f5f5f5', 
              borderRadius: 8 
            }}>
              <Row gutter={[16, 8]}>
                <Col span={12}>
                  <Text strong>Code: </Text>
                  <Text>{selectedDealerForMap.code}</Text>
                </Col>
                <Col span={12}>
                  <Text strong>Contact: </Text>
                  <Text>{selectedDealerForMap.contactPerson}</Text>
                </Col>
                <Col span={12}>
                  <Text strong>Phone: </Text>
                  <Text>{selectedDealerForMap.phone}</Text>
                </Col>
                <Col span={12}>
                  <Text strong>Type: </Text>
                  <Text>{selectedDealerForMap.dealerType}</Text>
                </Col>
                {selectedDealerForMap.location?.formattedAddress && (
                  <Col span={24}>
                    <Text strong>Address: </Text>
                    <Text>{selectedDealerForMap.location.formattedAddress}</Text>
                  </Col>
                )}
              </Row>
            </div>

            {/* Map Component */}
            <DealerLocationMap 
              dealer={selectedDealerForMap}
              height={500}
              showDirections={true}
            />
          </div>
        )}
      </Modal>

      {/* Address Map Picker Modal */}
      <AddressMapPicker
        visible={addressMapPickerVisible}
        onClose={() => setAddressMapPickerVisible(false)}
        onSelect={(locationData) => {
          // Update form fields
          form.setFieldValue('address', locationData.formattedAddress);
          setGooglePlacesInputValue(locationData.formattedAddress);
          setSelectedLocation(locationData);
          
          message.success('Address selected from map!');
        }}
        initialLocation={
          selectedLocation ? {
            lat: selectedLocation.coordinates?.lat,
            lng: selectedLocation.coordinates?.lng,
            address: form.getFieldValue('address')
          } : null
        }
      />
    </div>
  );
};

export default DealerMaster;
