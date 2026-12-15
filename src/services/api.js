// services/api.js
import axios from "axios";

const DEVELOPMENT_API_URL = "http://localhost:5000/api";
// const PRODUCTION_API_URL = "https://jainimpexcrmbackend.onrender.com/api";
const PRODUCTION_API_URL = "https://api.jainimpexmysuru.com/api";

const getApiBaseUrl = () => {
  if (
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return PRODUCTION_API_URL;
  }
  if (typeof process !== "undefined" && process.env && process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL;
  }
  return DEVELOPMENT_API_URL;
};

const API_BASE_URL = getApiBaseUrl();


class ApiService {
  constructor() {
    this.token = sessionStorage.getItem('token');
    this.isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    this.networkStatus = this.isOnline ? "online" : "offline";
    this.init();
  }

  setNetworkStatus(status) {
    if (this.networkStatus === status) return;
    this.networkStatus = status;
    this.isOnline = status !== "offline";
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("network-status-change", { detail: { status } })
      );
    }
  }

  init() {
    // Increase timeout for production (Render.com can be slower)
    const timeout =
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
        ? 60000 // 60 seconds for production
        : 30000; // 30 seconds for development

    this.axios = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: timeout,
      headers: {
        "Content-Type": "application/json",
      },
    });

    // Add token to requests
    this.axios.interceptors.request.use(
      (config) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        // Delivery Executive web module — scope APIs to selected company (same as SE/Dealer modules)
        const url = config.url || "";
        if (
          (url.includes("/de/") || url.includes("/admin/deliveries")) &&
          typeof window !== "undefined"
        ) {
          const company =
            localStorage.getItem("selectedCompany") || "jain-impex";
          if (config.method === "get" || config.method === "delete") {
            config.params = { company, ...(config.params || {}) };
          } else if (
            config.data &&
            typeof config.data === "object" &&
            !(config.data instanceof FormData)
          ) {
            config.data = { company, ...config.data };
          }
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Handle responses
    this.axios.interceptors.response.use(
      (response) => {
        this.setNetworkStatus("online");
        // For blob responses (like PDF downloads), return the full response
        if (response.config.responseType === "blob") {
          return response;
        }
        // For text responses (like HTML), return the full response
        if (response.config.responseType === "text") {
          return response;
        }
        return response.data;
      },
      (error) => {
        console.error("Error config:", error.config);

        let errorMessage = "Network error. Please check your connection.";
        const browserOffline = typeof navigator !== "undefined" && navigator.onLine === false;

        if (browserOffline) {
          errorMessage = "No internet connection. Please check your Wi-Fi or network.";
          this.setNetworkStatus("offline");
        } else if (error.code === "ECONNREFUSED") {
          errorMessage =
            "Cannot connect to server. Please make sure the backend is running.";
          this.setNetworkStatus("offline");
        } else if (error.code === "ECONNABORTED") {
          errorMessage = "Request timeout. Your connection seems slow — please try again.";
          this.setNetworkStatus("slow");
        } else if (error.response) {
          this.setNetworkStatus("online");
          errorMessage = error.response.data?.message || error.message;
          if (error.response.status === 401) {
            const reqUrl = error.config?.url || "";
            const isAuthAttempt =
              reqUrl.includes("/auth/login") || reqUrl.includes("/auth/logout");
            if (!isAuthAttempt) {
              this.setToken(null);
              if (typeof window !== "undefined") {
                window.dispatchEvent(
                  new CustomEvent("session-expired", {
                    detail: {
                      message: errorMessage,
                      anotherDevice: errorMessage.toLowerCase().includes("another device"),
                    },
                  })
                );
              }
            }
          }
        } else if (error.request) {
          this.setNetworkStatus(browserOffline ? "offline" : "slow");
          errorMessage = browserOffline
            ? "No internet connection. Please check your Wi-Fi or network."
            : "No response from server. Please try again.";
        }

        const enhancedError = new Error(errorMessage);
        enhancedError.response = error.response;
        enhancedError.status = error.response?.status;
        enhancedError.data = error.response?.data;
        // Preserve the axios code so callers can distinguish a TIMEOUT
        // (ambiguous — the write may have succeeded) from a real rejection.
        enhancedError.code = error.code;
        return Promise.reject(enhancedError);
      }
    );
  }

  setToken(token) {
    this.token = token;
    if (token) {
      sessionStorage.setItem("token", token);
      this.axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    } else {
      sessionStorage.removeItem("token");
      delete this.axios.defaults.headers.common["Authorization"];
    }
  }

  // Check if backend is reachable - removed health check
  async checkServerHealth() {
    try {
      // Try a simple request to check if server is reachable
      const response = await this.axios.get("/auth/check-auth").catch(() => {
        // If this fails, try the root endpoint
        return this.axios.get("/");
      });
      this.isOnline = true;
      return { success: true, data: response };
    } catch (error) {
      this.isOnline = false;
      return { success: false, error: error.message };
    }
  }

  // Auth methods
  async login(email, password, company) {
    try {
      const response = await this.axios.post("/auth/login", {
        email,
        password,
        company, // Include company in login request
      });
      if (response.success && response.token) {
        this.setToken(response.token);
      }
      return response;
    } catch (error) {
      throw error;
    }
  }

  async logout() {
    try {
      const response = await this.axios.post("/auth/logout");
      this.setToken(null);
      return response;
    } catch (error) {
      this.setToken(null);
      throw error;
    }
  }

  async getCurrentUser() {
    return await this.axios.get("/auth/me");
  }

  // User management methods
  async getUsers(params = {}) {
    return await this.axios.get("/users", { params });
  }

  async createUser(userData) {
    return await this.axios.post("/users", userData);
  }

  async updateUser(id, userData) {
    return await this.axios.put(`/users/${id}`, userData);
  }

  async deleteUser(id) {
    return await this.axios.delete(`/users/${id}`);
  }

  async updateUserPermissions(id, permissions, assignedRegions = []) {
    return await this.axios.put(`/users/${id}/permissions`, {
      permissions,
      assignedRegions,
    });
  }

  async getPermissionsConfig() {
    return await this.axios.get("/users/config/permissions");
  }

  async exportUsersToPDF(params = {}) {
    return await this.axios.get("/users/export/pdf", {
      params,
      responseType: "blob",
    });
  }

  // Employee Management Methods
  async getEmployees(params = {}) {
    return await this.axios.get("/employees", { params });
  }

  async getEmployee(id) {
    return await this.axios.get(`/employees/${id}`);
  }

  async createEmployee(employeeData) {
    return await this.axios.post("/employees", employeeData);
  }

  async updateEmployee(id, employeeData) {
    return await this.axios.put(`/employees/${id}`, employeeData);
  }

  async deleteEmployee(id) {
    return await this.axios.delete(`/employees/${id}`);
  }

  async getEmployeeStats() {
    return await this.axios.get("/employees/stats");
  }

  async createEmployeeWithImage(formData) {
    return await this.axios.post("/employees", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  // For updating employee with image
  async updateEmployeeWithImage(id, formData) {
    return await this.axios.put(`/employees/${id}`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  // Get employee face image URL
  async getEmployeeFaceImageUrl(employeeId) {
    return `${this.axios.defaults.baseURL}/employees/${employeeId}/face-image`;
  }

  // Attendance methods
  async punchIn(employeeId, location = "Office", faceVerified = false) {
    return await this.axios.post("/attendance/punch-in", {
      employeeId,
      location,
      faceVerified,
    });
  }

  async punchOut(employeeId, location = "Office", faceVerified = false) {
    return await this.axios.post("/attendance/punch-out", {
      employeeId,
      location,
      faceVerified,
    });
  }

  async getTodayAttendance() {
    return await this.axios.get("/attendance/today");
  }

  async getAttendance(params = {}) {
    return await this.axios.get("/attendance", { params });
  }

  async applyLeave(leaveData) {
    return await this.axios.post("/attendance/leave", leaveData);
  }

  // Leave management (approval workflow)
  async getLeaves(params = {}) {
    return await this.axios.get("/attendance/leaves", { params });
  }

  async approveLeave(leaveId) {
    return await this.axios.patch(`/attendance/leave/${leaveId}/approve`);
  }

  async rejectLeave(leaveId) {
    return await this.axios.patch(`/attendance/leave/${leaveId}/reject`);
  }

  async getAttendanceStats() {
    return await this.axios.get("/attendance/stats");
  }

  // Biometric punches (admin view of device fingerprint scans)
  async getBiometricPunches(params = {}) {
    return await this.axios.get("/biometric-view/punches", { params });
  }

  async getBiometricStats() {
    return await this.axios.get("/biometric-view/stats");
  }

  async pingBiometric() {
    return await this.axios.get("/biometric-view/ping");
  }

  // Device-enrolled cards (for the Employee Registration card-picker + unmapped panel)
  async getBiometricDeviceCards() {
    return await this.axios.get("/biometric-view/device-cards");
  }

  // ── HRMS settings / leave / loans / alerts / reports ──
  async getHrmsSettings() {
    return await this.axios.get("/hrms/settings");
  }
  async updateHrmsSettings(data) {
    return await this.axios.put("/hrms/settings", data);
  }
  async getLeavePolicy() {
    return await this.axios.get("/hrms/leave-policy");
  }
  async updateLeavePolicy(data) {
    return await this.axios.put("/hrms/leave-policy", data);
  }
  async getLeaveBalances(params = {}) {
    return await this.axios.get("/hrms/leave-balances", { params });
  }
  async adjustLeaveBalance(data) {
    return await this.axios.post("/hrms/leave-balances/adjust", data);
  }
  async runLeaveAccrual() {
    return await this.axios.post("/hrms/leave-balances/run-accrual");
  }
  async getLoans(params = {}) {
    return await this.axios.get("/hrms/loans", { params });
  }
  async createLoan(data) {
    return await this.axios.post("/hrms/loans", data);
  }
  async getLoan(id) {
    return await this.axios.get(`/hrms/loans/${id}`);
  }
  async cancelLoan(id) {
    return await this.axios.patch(`/hrms/loans/${id}/cancel`);
  }
  async getHrmsAlerts(params = {}) {
    return await this.axios.get("/hrms/alerts", { params });
  }
  async markHrmsAlertRead(id) {
    return await this.axios.patch(`/hrms/alerts/${id}/read`);
  }
  async markAttendanceDay(data) {
    return await this.axios.post("/hrms/attendance/mark-day", data);
  }
  async getWorkingTimeReport(params = {}) {
    return await this.axios.get("/hrms/working-time", { params });
  }

  // Get individual employee attendance details
  async getEmployeeAttendanceDetails(
    employeeId,
    period = "month",
    startDate = null,
    endDate = null
  ) {
    const params = { period };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    return await this.axios.get(`/attendance/employee/${employeeId}/details`, {
      params,
    });
  }

  // ===== BRAND MANAGEMENT METHODS (NEW HIERARCHY) =====
  async getBrands(params = {}) {
    return await this.axios.get("/brands", { params });
  }

  async getBrand(id) {
    return await this.axios.get(`/brands/${id}`);
  }

  async createBrand(brandData) {
    return await this.axios.post("/brands", brandData);
  }

  async updateBrand(id, brandData) {
    return await this.axios.put(`/brands/${id}`, brandData);
  }

  async deleteBrand(id, cascade = false) {
    return await this.axios.delete(`/brands/${id}?cascade=${cascade}`);
  }

  async getBrandStats() {
    return await this.axios.get("/brands/stats");
  }

  async getBrandChildCounts(brandId) {
    return await this.axios.get(`/brands/${brandId}/child-counts`);
  }

  // Brand → Categories (Nested Routes)
  async getBrandCategories(brandId, params = {}) {
    return await this.axios.get(`/brands/${brandId}/categories`, { params });
  }

  async createBrandCategory(brandId, categoryData) {
    return await this.axios.post(`/brands/${brandId}/categories`, categoryData);
  }

  // Brand → Category → Subcategories (Nested Routes)
  async getBrandCategorySubcategories(brandId, categoryId, params = {}) {
    return await this.axios.get(
      `/brands/${brandId}/categories/${categoryId}/subcategories`,
      { params }
    );
  }

  async createBrandCategorySubcategory(brandId, categoryId, subcategoryData) {
    return await this.axios.post(
      `/brands/${brandId}/categories/${categoryId}/subcategories`,
      subcategoryData
    );
  }

  // Brand → Category → Subcategory → Extended (Nested Routes)
  async getBrandCategorySubcategoryExtended(
    brandId,
    categoryId,
    subcategoryId,
    params = {}
  ) {
    return await this.axios.get(
      `/brands/${brandId}/categories/${categoryId}/subcategories/${subcategoryId}/extended`,
      { params }
    );
  }

  async createBrandCategorySubcategoryExtended(
    brandId,
    categoryId,
    subcategoryId,
    extendedData
  ) {
    return await this.axios.post(
      `/brands/${brandId}/categories/${categoryId}/subcategories/${subcategoryId}/extended`,
      extendedData
    );
  }

  // Category Management Methods
  async getCategories(params = {}) {
    return await this.axios.get("/categories", { params });
  }

  async getCategory(id) {
    return await this.axios.get(`/categories/${id}`);
  }

  async createCategory(categoryData) {
    return await this.axios.post("/categories", categoryData);
  }

  async updateCategory(id, categoryData) {
    return await this.axios.put(`/categories/${id}`, categoryData);
  }

  async deleteCategory(id) {
    return await this.axios.delete(`/categories/${id}`);
  }

  async getCategoryChildCounts(categoryId) {
    return await this.axios.get(`/categories/${categoryId}/child-counts`);
  }

  async deleteCategoryWithCascade(categoryId, cascade = false) {
    return await this.axios.delete(
      `/categories/${categoryId}/cascade?cascade=${cascade}`
    );
  }

  async getCategoryStats() {
    return await this.axios.get("/categories/stats");
  }

  async changeCategoryParent(categoryId, newBrandId) {
    return await this.axios.put(`/categories/${categoryId}/change-parent`, {
      newBrandId,
    });
  }

  async getCategoryParentChangePreview(categoryId, newBrandId) {
    return await this.axios.get(`/categories/${categoryId}/change-parent-preview`, {
      params: { newBrandId },
    });
  }

  // Category Hierarchy Management Methods (New Extended System)
  async getHierarchyItems(params = {}) {
    return await this.axios.get("/category-hierarchy", { params });
  }

  async getHierarchyItem(id) {
    return await this.axios.get(`/category-hierarchy/${id}`);
  }

  async createHierarchyItem(itemData) {
    return await this.axios.post("/category-hierarchy", itemData);
  }

  async updateHierarchyItem(id, itemData) {
    return await this.axios.put(`/category-hierarchy/${id}`, itemData);
  }

  async deleteHierarchyItem(id) {
    return await this.axios.delete(`/category-hierarchy/${id}`);
  }

  async getHierarchyTree(maxLevel = null) {
    const params = maxLevel ? { maxLevel } : {};
    return await this.axios.get("/category-hierarchy/tree", { params });
  }

  async getHierarchyStats() {
    return await this.axios.get("/category-hierarchy/stats");
  }

  // Get hierarchy items by level and parent
  async getHierarchyItemsByLevel(level, parent = null, params = {}) {
    return await this.axios.get("/category-hierarchy", {
      params: { ...params, level, parent },
    });
  }

  // Subcategory Management Methods
  async getSubcategoriesByCategory(categoryId, params = {}) {
    return await this.axios.get(`/categories/${categoryId}/subcategories`, {
      params,
    });
  }

  async getSubcategories(params = {}) {
    return await this.axios.get("/subcategories", { params });
  }

  async createSubcategory(categoryId, subcategoryData) {
    return await this.axios.post(
      `/categories/${categoryId}/subcategories`,
      subcategoryData
    );
  }

  async updateSubcategory(id, subcategoryData) {
    return await this.axios.put(`/subcategories/${id}`, subcategoryData);
  }

  async deleteSubcategory(id) {
    return await this.axios.delete(`/subcategories/${id}`);
  }

  async changeSubcategoryParent(subcategoryId, newCategoryId, newBrandId) {
    return await this.axios.put(`/subcategories/${subcategoryId}/change-parent`, {
      newCategoryId,
      newBrandId,
    });
  }

  async getSubcategoryParentChangePreview(subcategoryId, newCategoryId, newBrandId) {
    return await this.axios.get(`/subcategories/${subcategoryId}/change-parent-preview`, {
      params: { newCategoryId, newBrandId },
    });
  }

  // Get brands by hierarchy item
  async getBrandsByHierarchy(hierarchyId, params = {}) {
    return await this.axios.get(`/category-hierarchy/${hierarchyId}/brands`, {
      params,
    });
  }

  // Extended Subcategory Management Methods
  async getExtendedSubcategories(params = {}) {
    return await this.axios.get("/extended-subcategories", { params });
  }

  async getExtendedSubcategory(id) {
    return await this.axios.get(`/extended-subcategories/${id}`);
  }

  async createExtendedSubcategory(extendedSubcategoryData) {
    return await this.axios.post(
      "/extended-subcategories",
      extendedSubcategoryData
    );
  }

  async updateExtendedSubcategory(id, extendedSubcategoryData) {
    return await this.axios.put(
      `/extended-subcategories/${id}`,
      extendedSubcategoryData
    );
  }

  async deleteExtendedSubcategory(id) {
    return await this.axios.delete(`/extended-subcategories/${id}`);
  }

  async changeExtendedSubcategoryParent(
    extendedSubcategoryId,
    newParentId,
    newBrandId,
    newCategoryId,
    newSubcategoryId,
    parentType
  ) {
    return await this.axios.put(
      `/extended-subcategories/${extendedSubcategoryId}/change-parent`,
      {
        newParentId,
        newBrandId,
        newCategoryId,
        newSubcategoryId,
        parentType,
      }
    );
  }

  async getExtendedSubcategoryParentChangePreview(
    extendedSubcategoryId,
    newParentId,
    newBrandId,
    newCategoryId,
    newSubcategoryId,
    parentType
  ) {
    return await this.axios.get(
      `/extended-subcategories/${extendedSubcategoryId}/change-parent-preview`,
      {
        params: {
          newParentId,
          newBrandId,
          newCategoryId,
          newSubcategoryId,
          parentType,
        },
      }
    );
  }

  async getExtendedSubcategoryTree(params = {}) {
    return await this.axios.get("/extended-subcategories/tree", { params });
  }

  async getExtendedSubcategoriesBySubcategory(subcategoryId, params = {}) {
    return await this.axios.get(
      `/extended-subcategories/by-subcategory/${subcategoryId}`,
      { params }
    );
  }

  async getExtendedSubcategoriesByParent(parentId, params = {}) {
    // Use the new dedicated endpoint for parent-child relationships
    return await this.axios.get(
      `/extended-subcategories/by-parent/${parentId}`,
      { params }
    );
  }

  async getExtendedSubcategoryWithParentChain(extendedId) {
    return await this.axios.get(
      `/extended-subcategories/${extendedId}/parent-chain`
    );
  }

  async getBrandsByExtended(extendedId, params = {}) {
    // Get the extended subcategory details to determine its level
    try {
      const extendedResponse = await this.axios.get(
        `/extended-subcategories/${extendedId}`
      );
      if (extendedResponse.success && extendedResponse.item) {
        const extendedItem = extendedResponse.item;

        // Use the proper filtering with level information
        const response = await this.axios.get("/brands", {
          params: {
            ...params,
            extendedSubcategory: extendedId,
            level: extendedItem.level,
            category: extendedItem.category,
            subcategory: extendedItem.subcategory,
          },
        });
        return response;
      } else {
        // Fallback to basic filtering
        return await this.axios.get("/brands", {
          params: { ...params, extendedSubcategory: extendedId },
        });
      }
    } catch (error) {
      console.error("Error fetching brands by extended subcategory:", error);
      // Return empty result with proper structure
      return {
        success: true,
        brands: [],
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: 0,
          itemsPerPage: 10,
        },
      };
    }
  }

  // Get extended subcategories by level and parent
  async getExtendedSubcategoriesByLevel(
    level,
    category,
    subcategory,
    parent = null,
    params = {}
  ) {
    return await this.axios.get("/extended-subcategories", {
      params: { ...params, level, category, subcategory, parent },
    });
  }

  // Get Level 2 options (Extended Subcategories with level 2)
  async getLevel2Options(params = {}) {
    return await this.axios.get("/extended-subcategories", {
      params: { ...params, level: 2 },
    });
  }

  // Brand Management Methods
  async getBrandsBySubcategory(subcategoryId, params = {}) {
    return await this.axios.get(`/subcategories/${subcategoryId}/brands`, {
      params,
    });
  }

  async getBrands(params = {}) {
    return await this.axios.get("/brands", { params });
  }

  async createBrand(brandData) {
    // NEW HIERARCHY: Brands are top-level entities
    return await this.axios.post("/brands", brandData);
  }

  async updateBrand(id, brandData) {
    return await this.axios.put(`/brands/${id}`, brandData);
  }

  async deleteBrand(id) {
    return await this.axios.delete(`/brands/${id}`);
  }

  // Salary Management Methods
  async generateSalarySlip(salaryData) {
    return await this.axios.post("/salary/generate", salaryData);
  }

  async generateAllSalarySlips(generateData) {
    return await this.axios.post("/salary/generate-all", generateData);
  }

  async getSalarySlips(params = {}) {
    return await this.axios.get("/salary/slips", { params });
  }

  async getSalarySlip(id) {
    return await this.axios.get(`/salary/slip/${id}`);
  }

  async updateSalarySlipStatus(id, status) {
    return await this.axios.patch(`/salary/slip/${id}/status`, { status });
  }

  // Product Management Methods
  async getProducts(params = {}) {
    return await this.axios.get("/products", { params });
  }

  async getProduct(id) {
    return await this.axios.get(`/products/${id}`);
  }

  async createProduct(productData) {
    return await this.axios.post("/products", productData);
  }

  async updateProduct(id, productData) {
    return await this.axios.put(`/products/${id}`, productData);
  }

  // Price List methods
  async getPriceList(params = {}) {
    return await this.axios.get("/products/price-list", { params });
  }

  async updatePriceListItem(id, data) {
    return await this.axios.patch(`/products/price-list/${id}`, data);
  }

  async getPriceListHistory(params = {}) {
    return await this.axios.get("/products/price-list/history", { params });
  }

  async setOpeningStock(id, data) {
    return await this.axios.patch(`/products/price-list/${id}/opening-stock`, data);
  }

  // Audit Trail (edit log) methods
  async getAuditTrail(params = {}) {
    return await this.axios.get("/audit-trail", { params });
  }

  async getDocumentAuditTrail(entity, entityId) {
    return await this.axios.get(`/audit-trail/${entity}/${entityId}`);
  }

  // Trial Balance
  async getTrialBalance(params = {}) {
    return await this.axios.get("/trial-balance", { params });
  }

  // Day Book (voucher register)
  async getDayBook(params = {}) {
    return await this.axios.get("/day-book", { params });
  }

  async getDayBookVoucher(id) {
    return await this.axios.get(`/day-book/${id}`);
  }

  async getDayBookVoucherTypes() {
    return await this.axios.get("/day-book/voucher-types");
  }

  // Profit & Loss + General Ledger
  async getProfitLoss(params = {}) {
    return await this.axios.get("/financial-reports/profit-loss", { params });
  }

  async getGeneralLedger(params = {}) {
    return await this.axios.get("/financial-reports/general-ledger", { params });
  }

  async getLedgerAccounts() {
    return await this.axios.get("/financial-reports/ledger-accounts");
  }

  async getBooksHealthCheck() {
    return await this.axios.get("/financial-reports/health-check");
  }

  // GST Reports
  async getGSTR1(params = {}) {
    return await this.axios.get("/gst-reports/gstr1", { params });
  }

  async getHSNSummary(params = {}) {
    return await this.axios.get("/gst-reports/hsn-summary", { params });
  }

  async getGSTR3B(params = {}) {
    return await this.axios.get("/gst-reports/gstr3b", { params });
  }

  // AR / AP Aging
  async getReceivablesAging(params = {}) {
    return await this.axios.get("/aging-reports/receivables", { params });
  }

  async getPayablesAging(params = {}) {
    return await this.axios.get("/aging-reports/payables", { params });
  }

  // Fixed Assets + Depreciation
  async getFixedAssets(params = {}) {
    return await this.axios.get("/fixed-assets", { params });
  }

  async createFixedAsset(data) {
    return await this.axios.post("/fixed-assets", data);
  }

  async updateFixedAsset(id, data) {
    return await this.axios.put(`/fixed-assets/${id}`, data);
  }

  async deleteFixedAsset(id) {
    return await this.axios.delete(`/fixed-assets/${id}`);
  }

  async previewDepreciation(financialYear) {
    return await this.axios.get("/fixed-assets/depreciation/preview", { params: { financialYear } });
  }

  async runDepreciation(financialYear) {
    return await this.axios.post("/fixed-assets/depreciation/run", { financialYear });
  }

  // TDS
  async getTDSEntries(params = {}) {
    return await this.axios.get("/tds", { params });
  }

  async createTDSEntry(data) {
    return await this.axios.post("/tds", data);
  }

  async depositTDS(id, data) {
    return await this.axios.patch(`/tds/${id}/deposit`, data);
  }

  async getTDSSummary(params = {}) {
    return await this.axios.get("/tds/summary", { params });
  }

  // Year-End Checklist
  async getYearEndChecklist(financialYear) {
    return await this.axios.get("/year-end/checklist", { params: financialYear ? { financialYear } : {} });
  }

  async toggleYearEndChecklistItem(key, financialYear, done, note = "") {
    return await this.axios.patch(`/year-end/checklist/${key}`, { financialYear, done, note });
  }

  // Bank Reconciliation
  async getBankReconciliation(params = {}) {
    return await this.axios.get("/bank-reconciliation", { params });
  }

  async toggleBankClearance(bankAccountId, voucherId, cleared, clearedDate) {
    return await this.axios.patch("/bank-reconciliation/clear", { bankAccountId, voucherId, cleared, clearedDate });
  }

  async bulkBankClearance(bankAccountId, voucherIds, cleared) {
    return await this.axios.patch("/bank-reconciliation/clear-bulk", { bankAccountId, voucherIds, cleared });
  }

  async saveBankStatement(bankAccountId, statementBalance, statementDate) {
    return await this.axios.patch("/bank-reconciliation/statement", { bankAccountId, statementBalance, statementDate });
  }

  // Cash Flow Statement
  // Ratio Analysis & Funds Flow
  async getRatioAnalysis(params = {}) {
    return await this.axios.get("/ratio-analysis", { params });
  }

  async getFundsFlow(params = {}) {
    return await this.axios.get("/funds-flow", { params });
  }

  // Chart of accounts tree
  async getAccountTree(params = {}) {
    return await this.axios.get("/account-master/tree", { params });
  }

  async getCashFlow(params = {}) {
    return await this.axios.get("/cash-flow", { params });
  }

  // GSTR-2B Reconciliation
  async reconcileGSTR2B(payload) {
    return await this.axios.post("/gst-reports/gstr2b-reconcile", payload);
  }

  async uploadProductImage(formData) {
    return await this.axios.post("/products/upload-image", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async exportProductsToPDF(params = {}) {
    return await this.axios.get("/products/export/pdf", {
      params,
      responseType: "blob",
    });
  }

  async exportProductsToExcel(params = {}) {
    return await this.axios.get("/products/export/excel", {
      params,
      responseType: "blob",
    });
  }

  async deleteProduct(id) {
    return await this.axios.delete(`/products/${id}`);
  }

  async getProductStats() {
    return await this.axios.get("/products/stats", { timeout: 60000 });
  }

  // App Settings (e.g. GST rates) — stored per company in DB
  async getSetting(key) {
    return await this.axios.get(`/settings/${key}`);
  }

  async saveSetting(key, value) {
    return await this.axios.put(`/settings/${key}`, { value });
  }

  // Get 6-month sales quantity for a product from DealerInvoice (company-scoped)
  async get6MonthSalesQty(productId) {
    return await this.axios.get(`/purchase-orders/sales-6month/${productId}`);
  }

  // Dealer Pricing Methods
  async getDealerPricing(params = {}) {
    return await this.axios.get("/dealer-pricing", { params, timeout: 60000 });
  }

  async getDealerPricingByProduct(productId) {
    return await this.axios.get(`/dealer-pricing/product/${productId}`);
  }

  async createOrUpdateDealerPricing(pricingData) {
    return await this.axios.post("/dealer-pricing", pricingData);
  }

  async updateDealerPricing(id, pricingData) {
    return await this.axios.put(`/dealer-pricing/${id}`, pricingData);
  }

  async bulkUpdateDealerPricing(updates) {
    return await this.axios.post("/dealer-pricing/bulk-update", { updates });
  }

  // Enhanced Dealer Pricing Methods
  async getDealerPricingFilterOptions() {
    return await this.axios.get("/dealer-pricing/filter-options");
  }

  async previewBulkPriceChanges(data) {
    return await this.axios.post("/dealer-pricing/preview-bulk-changes", data);
  }

  async applyBulkPriceChanges(data) {
    return await this.axios.post("/dealer-pricing/apply-bulk-changes", data);
  }

  async getScheduledPriceChanges(params = {}) {
    return await this.axios.get("/dealer-pricing/scheduled-changes", { params });
  }

  async applyScheduledPriceChanges() {
    return await this.axios.post("/dealer-pricing/apply-scheduled-changes");
  }

  async cancelScheduledPriceChange(scheduleId) {
    return await this.axios.delete(`/dealer-pricing/scheduled-changes/${scheduleId}`);
  }

  async getPriceHistory(productId, params = {}) {
    return await this.axios.get(`/dealer-pricing/price-history/${productId}`, { params });
  }

  async getAllPriceHistory(params = {}) {
    return await this.axios.get('/dealer-pricing/all-price-history', { params });
  }

  async updateDiscountInfo() {
    return await this.axios.post("/dealer-pricing/update-discount-info");
  }

  async syncPurchasePrices(data = {}) {
    return await this.axios.post("/dealer-pricing/sync-purchase-prices", data);
  }

  // New comprehensive pricing methods
  async getComprehensivePricing(params = {}) {
    return await this.axios.get("/dealer-pricing/comprehensive", { params });
  }

  async syncPurchasePricesFromInvoices() {
    return await this.axios.post("/dealer-pricing/sync-purchase-prices-from-invoices");
  }

  async getProductsByCategory(categoryId) {
    return await this.axios.get(`/products/category/${categoryId}`);
  }

  async getProductsByBrand(brandId) {
    return await this.axios.get(`/products/brand/${brandId}`);
  }

  // Region Management Methods
  async getRegions(params = {}) {
    return await this.axios.get("/regions", { params });
  }

  async getRegion(id) {
    return await this.axios.get(`/regions/${id}`);
  }

  async createRegion(regionData) {
    return await this.axios.post("/regions", regionData);
  }

  async updateRegion(id, regionData) {
    return await this.axios.put(`/regions/${id}`, regionData);
  }

  async deleteRegion(id) {
    return await this.axios.delete(`/regions/${id}`);
  }

  async getRegionStats() {
    return await this.axios.get("/regions/stats");
  }

  // Route Management Methods
  async getRoutes(params = {}) {
    return await this.axios.get("/routes", { params });
  }

  async getRoute(id) {
    return await this.axios.get(`/routes/${id}`);
  }

  async createRoute(routeData) {
    return await this.axios.post("/routes", routeData);
  }

  async updateRoute(id, routeData) {
    return await this.axios.put(`/routes/${id}`, routeData);
  }

  async deleteRoute(id) {
    return await this.axios.delete(`/routes/${id}`);
  }

  async getRouteStats() {
    return await this.axios.get("/routes/stats");
  }

  // Dealer Management Methods
  async getDealers(params = {}) {
    return await this.axios.get("/dealers", { params });
  }

  async getDealer(id) {
    return await this.axios.get(`/dealers/${id}`);
  }

  async createDealer(dealerData) {
    return await this.axios.post("/dealers", dealerData);
  }

  async updateDealer(id, dealerData) {
    return await this.axios.put(`/dealers/${id}`, dealerData);
  }

  async deleteDealer(id) {
    return await this.axios.delete(`/dealers/${id}`);
  }

  async getDealerStats() {
    return await this.axios.get("/dealers/stats");
  }

  async getDealerPermissionOptions() {
    return await this.axios.get("/dealers/permission-options");
  }

  async getDealerCompleteInfo(id) {
    return await this.axios.get(`/dealers/${id}/complete-info`);
  }

  async uploadDealerDocuments(id, formData) {
    try {
      const response = await this.axios.post(
        `/dealers/${id}/documents`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response;
    } catch (error) {
      console.error("Upload API error:", error);
      console.error("Error response:", error.response?.data);
      console.error("Error status:", error.response?.status);
      throw error;
    }
  }

  // Dealer Product Access Control Methods
  async getDealerAccessibleProducts(dealerId, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.axios.get(`/dealers/${dealerId}/accessible-products?${queryString}`);
  }

  async getDealerHierarchyOptions(dealerId) {
    return await this.axios.get(`/dealers/${dealerId}/hierarchy-options`);
  }

  // Dealer Type Management Methods
  async getDealerTypes(params = {}) {
    return await this.axios.get("/dealer-types", { params });
  }

  async getDealerType(id) {
    return await this.axios.get(`/dealer-types/${id}`);
  }

  async createDealerType(dealerTypeData) {
    return await this.axios.post("/dealer-types", dealerTypeData);
  }

  async updateDealerType(id, dealerTypeData) {
    return await this.axios.put(`/dealer-types/${id}`, dealerTypeData);
  }

  async deleteDealerType(id) {
    return await this.axios.delete(`/dealer-types/${id}`);
  }

  // Dealer Category Management Methods
  async getDealerCategories(params = {}) {
    return await this.axios.get("/dealer-categories/getall", { params });
  }

  async getDealerCategory(id) {
    return await this.axios.get(`/dealer-categories/${id}`);
  }

  async createDealerCategory(dealerCategoryData) {
    return await this.axios.post(
      "/dealer-categories/create",
      dealerCategoryData
    );
  }

  async updateDealerCategory(id, dealerCategoryData) {
    return await this.axios.put(`/dealer-categories/${id}`, dealerCategoryData);
  }

  async deleteDealerCategory(id) {
    return await this.axios.delete(`/dealer-categories/${id}`);
  }

  // Expense Category Management Methods
  async getExpenseCategories(params = {}) {
    return await this.axios.get("/expense-categories/getall", { params });
  }

  async createExpenseCategory(expenseCategoryData) {
    return await this.axios.post(
      "/expense-categories/create",
      expenseCategoryData
    );
  }

  async updateExpenseCategory(id, expenseCategoryData) {
    return await this.axios.put(
      `/expense-categories/${id}`,
      expenseCategoryData
    );
  }

  async deleteExpenseCategory(id) {
    return await this.axios.delete(`/expense-categories/${id}`);
  }

  // Add to ApiService class in api.js

  // Supplier Management Methods
  async getSuppliers(params = {}) {
    return await this.axios.get("/suppliers", { params });
  }

  async getSupplier(id) {
    return await this.axios.get(`/suppliers/${id}`);
  }

  async createSupplier(supplierData) {
    return await this.axios.post("/suppliers", supplierData);
  }

  async updateSupplier(id, supplierData) {
    return await this.axios.put(`/suppliers/${id}`, supplierData);
  }

  async deleteSupplier(id) {
    return await this.axios.delete(`/suppliers/${id}`);
  }

  async getSupplierStats() {
    return await this.axios.get("/suppliers/stats");
  }

  // Reference Data Methods
  async getSchemeTypes() {
    return await this.axios.get("/reference/scheme-types");
  }

  async getPaymentTerms() {
    return await this.axios.get("/reference/payment-terms");
  }

  async createSchemeType(schemeTypeData) {
    return await this.axios.post("/reference/scheme-types", schemeTypeData);
  }

  async createPaymentTerm(paymentTermData) {
    return await this.axios.post("/reference/payment-terms", paymentTermData);
  }

  // Discount Mapping Management Methods
  async getDiscountMappings(params = {}) {
    return await this.axios.get("/discount-mappings", { params });
  }

  async getDiscountMapping(id) {
    return await this.axios.get(`/discount-mappings/${id}`);
  }

  async createDiscountMapping(discountMappingData) {
    return await this.axios.post("/discount-mappings", discountMappingData);
  }

  async updateDiscountMapping(id, discountMappingData) {
    return await this.axios.put(
      `/discount-mappings/${id}`,
      discountMappingData
    );
  }

  async deleteDiscountMapping(id) {
    return await this.axios.delete(`/discount-mappings/${id}`);
  }

  async approveDiscountMapping(id, action, remarks = "") {
    const status = action === "approve" ? "Approved" : "Rejected";
    return await this.axios.patch(`/discount-mappings/${id}/status`, {
      status,
      rejectionReason: remarks,
    });
  }

  async getDiscountStats(params = {}) {
    return await this.axios.get("/discount-mappings/stats", { params });
  }

  async getApplicableDiscounts(
    productId,
    mappingType = "sales",
    dealerType = null
  ) {
    const params = { mappingType };
    if (dealerType) params.dealerType = dealerType;
    return await this.axios.get(
      `/discount-mappings/product/${productId}/applicable`,
      { params }
    );
  }

  async calculateDiscount(data) {
    return await this.axios.post("/discount-mappings/calculate", data);
  }

  async updateDiscountMappingStatus(id, status, rejectionReason = "") {
    return await this.axios.patch(`/discount-mappings/${id}/status`, {
      status,
      rejectionReason,
    });
  }

  // Purchase Discount APIs
  async getPurchaseDiscounts(params = {}) {
    return await this.axios.get('/purchase-discounts', { params });
  }

  async getPurchaseDiscount(id) {
    return await this.axios.get(`/purchase-discounts/${id}`);
  }

  async createPurchaseDiscount(discountData) {
    return await this.axios.post('/purchase-discounts', discountData);
  }

  async updatePurchaseDiscount(id, discountData) {
    return await this.axios.put(`/purchase-discounts/${id}`, discountData);
  }

  async deletePurchaseDiscount(id) {
    return await this.axios.delete(`/purchase-discounts/${id}`);
  }

  async getApplicablePurchaseDiscounts(productId, supplierId) {
    return await this.axios.get(`/purchase-discounts/applicable/${productId}/${supplierId}`);
  }

  async getPurchaseDiscountFilterOptions() {
    return await this.axios.get('/purchase-discounts/filter-options');
  }

  async approvePurchaseDiscount(id, action, approvalRemarks) {
    return await this.axios.put(`/purchase-discounts/${id}/approve`, {
      action,
      approvalRemarks
    });
  }

  // Schemes Management Methods
  async addScheme(schemeData) {
    return await this.axios.post("/schemes", schemeData);
  }

  async getSchemes(params = {}) {
    return await this.axios.get("/schemes", { params });
  }

  async getScheme(id) {
    return await this.axios.get(`/schemes/${id}`);
  }

  async updateScheme(id, schemeData) {
    return await this.axios.put(`/schemes/${id}`, schemeData);
  }

  async deleteScheme(id) {
    return await this.axios.delete(`/schemes/${id}`);
  }

  async getSchemeStats() {
    return await this.axios.get("/schemes/stats");
  }

  // Points Management Methods
  async addPoints(pointsData) {
    return await this.axios.post("/points", pointsData);
  }

  async getPoints(params = {}) {
    return await this.axios.get("/points", { params });
  }

  async getPointsStats(params = {}) {
    return await this.axios.get("/points/stats", { params });
  }

  async getPointsByBrand(brandId, params = {}) {
    return await this.axios.get(`/points/brand/${brandId}`, { params });
  }

  async updatePoints(id, pointsData) {
    return await this.axios.put(`/points/${id}`, pointsData);
  }

  async deletePoints(id) {
    return await this.axios.delete(`/points/${id}`);
  }

  // Slab-based points helpers (Scope -> Condition -> Slabs -> Reward)
  async checkPointsSchemeCode(code, excludeId) {
    const params = { code };
    if (excludeId) params.excludeId = excludeId;
    return await this.axios.get("/points/check-code", { params });
  }

  // Turnover Discount Methods
  async getTurnoverDiscounts(params = {}) {
    return await this.axios.get("/turnover-discounts", { params });
  }

  async getTurnoverProgress(params = {}) {
    return await this.axios.get("/turnover-discounts/progress", { params });
  }

  async getTurnoverDiscount(id) {
    return await this.axios.get(`/turnover-discounts/${id}`);
  }

  async addTurnoverDiscount(data) {
    return await this.axios.post("/turnover-discounts", data);
  }

  async updateTurnoverDiscount(id, data) {
    return await this.axios.put(`/turnover-discounts/${id}`, data);
  }

  // Dealer Turnover Discount Methods
  async getDealerTurnoverDiscounts(params = {}) {
    return await this.axios.get("/dealer-turnover-discounts", { params });
  }
  async getDealerTurnoverProgress(params = {}) {
    return await this.axios.get("/dealer-turnover-discounts/progress", { params });
  }
  async getDealerTurnoverDiscount(id) {
    return await this.axios.get(`/dealer-turnover-discounts/${id}`);
  }
  async addDealerTurnoverDiscount(data) {
    return await this.axios.post("/dealer-turnover-discounts", data);
  }
  async updateDealerTurnoverDiscount(id, data) {
    return await this.axios.put(`/dealer-turnover-discounts/${id}`, data);
  }
  async deleteDealerTurnoverDiscount(id) {
    return await this.axios.delete(`/dealer-turnover-discounts/${id}`);
  }

  // ==========================================================================
  // Scheme / Slab-based Offer Methods  (/api/schemes)
  //
  // A scheme = Scope (what to buy) -> Condition -> Slabs -> Reward.
  // Progress accumulates per dealer across ALL orders in the validity window,
  // so an offer is never lost to order splitting (CD/Regular) or partial
  // dispatch. Achievements freeze only when the dealer invoice is approved.
  //
  // NOTE: getSchemes / getScheme / updateScheme / deleteScheme / getSchemeStats
  // are already declared above in "Schemes Management Methods" and are shared
  // with this module. Only the new endpoints are added here.
  // ==========================================================================

  async createScheme(data) {
    return await this.axios.post("/schemes", data);
  }
  async checkSchemeCode(schemeCode) {
    return await this.axios.get("/schemes/check-code", { params: { schemeCode } });
  }
  async getSchemeFilterOptions(params = {}) {
    return await this.axios.get("/schemes/filter-options", { params });
  }

  /**
   * Advisory preview used on the Sales Order screen, right after products are
   * picked. Writes nothing — it tells the salesperson whether an offer applies.
   * @param {{dealerId: string, lines: Array}} payload
   */
  async previewSchemes(payload) {
    return await this.axios.post("/schemes/preview", payload);
  }

  // --- Progress register (dealer x scheme x window) ---
  async getSchemeProgress(params = {}) {
    return await this.axios.get("/schemes/progress", { params });
  }

  // --- Entitlements (detected rewards awaiting manual processing) ---
  async getSchemeEntitlements(params = {}) {
    return await this.axios.get("/schemes/entitlements", { params });
  }
  async editSchemeEntitlement(id, data) {
    return await this.axios.patch(`/schemes/entitlements/${id}`, data);
  }
  async rejectSchemeEntitlement(id, data = {}) {
    return await this.axios.post(`/schemes/entitlements/${id}/reject`, data);
  }
  async processSchemeEntitlement(id, data = {}) {
    return await this.axios.post(`/schemes/entitlements/${id}/process`, data);
  }

  // --- Reports ---
  async getSchemeReport(params = {}) {
    return await this.axios.get("/schemes/reports/summary", { params });
  }
  async getSchemeDealerReport(id, params = {}) {
    return await this.axios.get(`/schemes/${id}/report`, { params });
  }

  // Add these methods to your ApiService class in api.js

  // Expense Types Management Methods
  async getExpenseTypes(params = {}) {
    return await this.axios.get("/expense-types", { params });
  }

  async createExpenseType(expenseTypeData) {
    return await this.axios.post("/expense-types", expenseTypeData);
  }

  async updateExpenseType(id, expenseTypeData) {
    return await this.axios.put(`/expense-types/${id}`, expenseTypeData);
  }

  async deleteExpenseType(id) {
    return await this.axios.delete(`/expense-types/${id}`);
  }

  // Claim Types Management Methods
  async getClaimTypes(params = {}) {
    return await this.axios.get("/claim-types", { params });
  }

  async createClaimType(claimTypeData) {
    return await this.axios.post("/claim-types", claimTypeData);
  }

  async updateClaimType(id, claimTypeData) {
    return await this.axios.put(`/claim-types/${id}`, claimTypeData);
  }

  async deleteClaimType(id) {
    return await this.axios.delete(`/claim-types/${id}`);
  }

  // Expense Management Methods
  async getExpenses(params = {}) {
    return await this.axios.get("/expenses", { params });
  }

  async getExpense(id) {
    return await this.axios.get(`/expenses/${id}`);
  }

  async createExpense(expenseData) {
    return await this.axios.post("/expenses", expenseData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async updateExpense(id, expenseData) {
    return await this.axios.put(`/expenses/${id}`, expenseData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async deleteExpense(id) {
    return await this.axios.delete(`/expenses/${id}`);
  }

  async getExpenseStats(params = {}) {
    return await this.axios.get("/expenses/stats/summary", { params });
  }

  // Claim Management Methods
  async getClaims(params = {}) {
    return await this.axios.get("/claims", { params });
  }

  async getClaim(id) {
    return await this.axios.get(`/claims/${id}`);
  }

  async createClaim(claimData) {
    return await this.axios.post("/claims", claimData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async updateClaim(id, claimData) {
    return await this.axios.put(`/claims/${id}`, claimData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async approveClaim(id, approvalData) {
    return await this.axios.put(`/claims/${id}/approve`, approvalData);
  }

  async updateClaimPayment(id, paymentData) {
    return await this.axios.put(`/claims/${id}/payment`, paymentData);
  }

  async deleteClaim(id) {
    return await this.axios.delete(`/claims/${id}`);
  }

  async getClaimStats(params = {}) {
    return await this.axios.get("/claims/stats/summary", { params });
  }

  // Warehouse Management Methods
  async getWarehouses(params = {}) {
    return await this.axios.get("/warehouses", { params });
  }

  async getWarehouse(id) {
    return await this.axios.get(`/warehouses/${id}`);
  }

  async createWarehouse(warehouseData) {
    return await this.axios.post("/warehouses", warehouseData);
  }

  async updateWarehouse(id, warehouseData) {
    return await this.axios.put(`/warehouses/${id}`, warehouseData);
  }

  async deleteWarehouse(id) {
    return await this.axios.delete(`/warehouses/${id}`);
  }

  async getWarehouseStats(params = {}) {
    return await this.axios.get("/warehouses/stats/summary", { params });
  }

  async getWarehousesByRegion(regionId) {
    return await this.axios.get(`/warehouses/region/${regionId}`);
  }

  // Purchase Order Management Methods
  async createPurchaseOrder(purchaseOrderData) {
    return await this.axios.post("/purchase-orders", purchaseOrderData);
  }

  async getPurchaseOrders(params = {}) {
    return await this.axios.get("/purchase-orders", { params });
  }

  async getPurchaseOrder(id) {
    return await this.axios.get(`/purchase-orders/${id}`);
  }

  async updatePurchaseOrder(id, purchaseOrderData) {
    return await this.axios.put(`/purchase-orders/${id}`, purchaseOrderData);
  }

  async deletePurchaseOrder(id) {
    return await this.axios.delete(`/purchase-orders/${id}`);
  }

  async updatePurchaseOrderStatus(id, status) {
    return await this.axios.patch(`/purchase-orders/${id}/status`, { status });
  }

  async getPurchaseOrderStats(params = {}) {
    return await this.axios.get("/purchase-orders/stats", { params });
  }

  // Get Last Purchase Price for a Product
  async getLastPurchasePrice(productId, supplierId = null) {
    const params = {};
    if (supplierId) {
      params.supplierId = supplierId;
    }
    return await this.axios.get(`/purchase-orders/last-price/${productId}`, {
      params,
    });
  }

  // GRN Management Methods
  async createGRN(grnData) {
    return await this.axios.post("/grn", grnData);
  }

  async getGRNs(params = {}) {
    return await this.axios.get("/grn", { params });
  }

  async getGRN(id) {
    return await this.axios.get(`/grn/${id}`);
  }

  async updateGRN(id, grnData) {
    return await this.axios.put(`/grn/${id}`, grnData);
  }

  async deleteGRN(id) {
    return await this.axios.delete(`/grn/${id}`);
  }

  async getGRNStats() {
    return await this.axios.get("/grn/stats");
  }

  async getApprovedPOs(search = "", supplierId = "") {
    return await this.axios.get("/grn/approved-pos", {
      params: { search, ...(supplierId && { supplierId }) },
    });
  }

  // GRN Inspection (Stage 2 - completes the GRN)
  async inspectGRN(id, inspectionData) {
    return await this.axios.put(`/grn/${id}/inspect`, inspectionData);
  }

  // Extend PO expiration date
  async extendPOExpiration(poId, data) {
    return await this.axios.put(`/grn/po/${poId}/extend-expiration`, data);
  }

  // Stock Management Methods
  async getStock(params = {}) {
    return await this.axios.get("/stock", { params, timeout: 60000 });
  }

  async getStockByProducts(productIds = []) {
    return await this.axios.post("/stock/by-products", { productIds }, { timeout: 15000 });
  }

  getStockStreamUrl() {
    const token = sessionStorage.getItem('token') || this.token;
    if (!token) return null;
    return `${API_BASE_URL}/stock/stream?token=${encodeURIComponent(token)}`;
  }

  async getStockHistory(productId, params = {}) {
    return await this.axios.get(`/stock/${productId}/history`, { params });
  }

  async getStockAlerts(params = {}) {
    return await this.axios.get("/stock/alerts", { params, timeout: 60000 });
  }

  async getInventoryRiskSummary(params = {}) {
    return await this.axios.get("/stock/risk/summary", { params, timeout: 60000 });
  }

  async getStockTransfers(params = {}) {
    return await this.axios.get("/stock/transfers", { params });
  }

  async createStockTransfer(transferData) {
    return await this.axios.post("/stock/transfer", transferData);
  }

  // Stock Adjustment Methods
  async createStockAdjustment(adjustmentData) {
    return await this.axios.post("/stock-adjustments", adjustmentData);
  }

  async getStockAdjustments(params = {}) {
    return await this.axios.get("/stock-adjustments", { params });
  }

  // Get Single Stock Adjustment
  async getStockAdjustment(id) {
    return await this.axios.get(`/stock-adjustments/${id}`);
  }

  async getStockAdjustmentStats() {
    return await this.axios.get("/stock-adjustments/stats");
  }

  // Get stock adjustments for a specific product
  async getProductStockAdjustments(productId, params = {}) {
    return await this.axios.get(`/stock-adjustments/product/${productId}`, { params });
  }

  async deleteStockAdjustment(id) {
    return await this.axios.delete(`/stock-adjustments/${id}`);
  }

  async approveStockAdjustment(id, data = {}) {
    return await this.axios.patch(`/stock-adjustments/${id}/approve`, data);
  }

  async rejectStockAdjustment(id, data = {}) {
    return await this.axios.patch(`/stock-adjustments/${id}/reject`, data);
  }

  // Cheque Management Methods
  async getCheques(params = {}) {
    return await this.axios.get("/cheques", { params });
  }

  async getCheque(id) {
    return await this.axios.get(`/cheques/${id}`);
  }

  async createCheque(chequeData) {
    return await this.axios.post("/cheques", chequeData);
  }

  async updateCheque(id, chequeData) {
    return await this.axios.put(`/cheques/${id}`, chequeData);
  }

  async deleteCheque(id) {
    return await this.axios.delete(`/cheques/${id}`);
  }

  async getChequeStats(params = {}) {
    return await this.axios.get("/cheques/stats/summary", { params });
  }

  async getChequesByDealer(dealerId, params = {}) {
    return await this.axios.get(`/cheques/dealer/${dealerId}`, { params });
  }

  async getChequesByStatus(status, params = {}) {
    return await this.axios.get(`/cheques/status/${status}`, { params });
  }

  async updateChequeStatus(id, status, details = {}) {
    return await this.axios.patch(`/cheques/${id}/status`, { status, ...details });
  }

  async getChequeReport(params = {}) {
    return await this.axios.get("/cheques/report", { params });
  }
  // Sales Order Management Methods
  async getSalesOrders(params = {}) {
    return await this.axios.get("/sales-orders", { params });
  }

  async getSalesOrder(id) {
    return await this.axios.get(`/sales-orders/${id}`);
  }

  async createSalesOrder(salesOrderData) {
    // Creating an order is the heaviest write in the app (stock validation,
    // credit exposure, scheme evaluation). It gets a larger budget than the
    // 60s global default so a busy server does not surface a false "timeout".
    return await this.axios.post("/sales-orders", salesOrderData, { timeout: 180000 });
  }

  async updateSalesOrder(id, salesOrderData) {
    return await this.axios.put(`/sales-orders/${id}`, salesOrderData);
  }

  async assignWarehouseToOutOfStockOrder(id, warehouseData) {
    return await this.axios.patch(`/sales-orders/${id}/assign-warehouse`, warehouseData);
  }

  async deleteSalesOrder(id) {
    return await this.axios.delete(`/sales-orders/${id}`);
  }

  async updateSalesOrderStatus(id, statusData) {
    return await this.axios.patch(`/sales-orders/${id}/status`, statusData);
  }

  async getSalesOrderStats(params = {}) {
    return await this.axios.get("/sales-orders/stats/summary", { params });
  }

  async getProductStock(productId, params = {}) {
    return await this.axios.get(`/sales-orders/product/${productId}/stock`, {
      params,
    });
  }

  async getPendingQuantities(params = {}) {
    return await this.axios.get("/sales-orders/pending-quantities", { params });
  }

  // Expiry Management Methods
  async setOrderExpiry(id, expiryData) {
    return await this.axios.patch(`/sales-orders/${id}/set-expiry`, expiryData);
  }

  async extendOrderExpiry(id, expiryData) {
    return await this.axios.patch(`/sales-orders/${id}/extend-expiry`, expiryData);
  }

  async expireOrderNow(id, reasonData) {
    return await this.axios.patch(`/sales-orders/${id}/expire-now`, reasonData);
  }

  async getOrdersExpiringSoon(days = 1) {
    return await this.axios.get("/sales-orders/expiring-soon", { params: { days } });
  }

  async cancelOrderExpiry(id, reasonData) {
    return await this.axios.patch(`/sales-orders/${id}/cancel-expiry`, reasonData);
  }

  async autoExpireOrders() {
    return await this.axios.post('/sales-orders/auto-expire');
  }

  async previewSalesOrderCredit(payload) {
    return await this.axios.post('/sales-orders/credit-preview', payload);
  }

  async approveCreditOverlimit(id, approvalData) {
    return await this.axios.patch(`/sales-orders/${id}/approve-credit-overlimit`, approvalData);
  }

  async rejectCreditOverlimit(id, payload) {
    return await this.axios.patch(`/sales-orders/${id}/reject-credit-overlimit`, payload);
  }

  // Stock Arrival Tracking Methods
  async getOrderStockStatus(id) {
    return await this.axios.get(`/sales-orders/${id}/stock-status`);
  }

  async refreshOrderStockStatus(id) {
    return await this.axios.post(`/sales-orders/${id}/refresh-stock-status`);
  }

  async migrateOrderStockStatus() {
    return await this.axios.post('/sales-orders/migrate-stock-status');
  }

  async autoRefreshAllStockStatus() {
    return await this.axios.post('/sales-orders/auto-refresh-stock-status');
  }

  async getDispatchDeviations(params = {}) {
    return await this.axios.get('/sales-orders/dispatch-deviations', { params });
  }

  async partialDispatch(id, data) {
    return await this.axios.patch(`/sales-orders/${id}/partial-dispatch`, data);
  }

  async createSalesOrderWithAutoSplit(orderData) {
    // Auto-split can create TWO orders in one request, so it needs the same
    // enlarged budget as createSalesOrder.
    return await this.axios.post('/sales-orders/auto-split', orderData, { timeout: 180000 });
  }

  async migrateDiscountTotals() {
    return await this.axios.post('/sales-orders/migrate-discount-totals', {});
  }

  async checkStockAvailability(productIds, warehouseId) {
    return await this.axios.post('/sales-orders/check-stock-availability', {
      productIds,
      warehouseId
    });
  }

  async getDealerTypes(params = {}) {
    return await this.axios.get("/dealer-types", { params });
  }

  // Dealer Invoice Management Methods
  async getDealerInvoices(params = {}) {
    return await this.axios.get("/dealer-invoices", { params, timeout: 60000 });
  }

  async getDealerInvoice(id) {
    return await this.axios.get(`/dealer-invoices/${id}`);
  }

  async getLastFinalizedSalesOrderFamilyInvoiceDiscount(dealerId, subcategoryId) {
    return await this.axios.get(
      `/sales-orders/dealer-family-last-invoice-discount/${dealerId}/${subcategoryId}`
    );
  }

  async getLastFinalizedDealerFamilyDiscount(dealerId, subcategoryId) {
    return await this.axios.get(
      `/dealer-invoices/last-finalized-discount/${dealerId}/${subcategoryId}`
    );
  }

  async getDealerSalesOrders(dealerId, params = {}) {
    return await this.axios.get(`/dealer-invoices/sales-orders/${dealerId}`, {
      params,
    });
  }

  async calculateDiscountsAndPoints(data) {
    return await this.axios.post("/dealer-invoices/calculate-discounts", data);
  }

  async createDealerInvoice(invoiceData) {
    return await this.axios.post("/dealer-invoices", invoiceData);
  }

  async approveDealerInvoice(id) {
    return await this.axios.put(`/dealer-invoices/${id}/approve`);
  }

  async updateDealerInvoice(id, invoiceData) {
    return await this.axios.put(`/dealer-invoices/${id}`, invoiceData);
  }

  async deleteDealerInvoice(id, data) {
    return await this.axios.delete(`/dealer-invoices/${id}`, { data });
  }

  async getInvoiceStats(params = {}) {
    return await this.axios.get("/dealer-invoices/stats/overview", { params });
  }

  // Invoice Print Template Methods
  async getPrintTemplates() {
    return await this.axios.get("/invoice-print-templates");
  }

  async getPrintTemplate(id) {
    return await this.axios.get(`/invoice-print-templates/${id}`);
  }

  async getDefaultPrintTemplate() {
    return await this.axios.get("/invoice-print-templates/default");
  }

  async createPrintTemplate(templateData) {
    return await this.axios.post("/invoice-print-templates", templateData);
  }

  async updatePrintTemplate(id, templateData) {
    return await this.axios.put(`/invoice-print-templates/${id}`, templateData);
  }

  async deletePrintTemplate(id) {
    return await this.axios.delete(`/invoice-print-templates/${id}`);
  }

  // Credit Note Management Methods
  async getCreditNotes(params = {}) {
    return await this.axios.get("/credit-notes", { params });
  }

  async getCreditNote(id) {
    return await this.axios.get(`/credit-notes/${id}`);
  }

  async createCreditNote(data) {
    return await this.axios.post("/credit-notes", data);
  }

  async updateCreditNote(id, data) {
    return await this.axios.put(`/credit-notes/${id}`, data);
  }

  async updateCreditNoteStatus(id, data) {
    return await this.axios.patch(`/credit-notes/${id}/status`, data);
  }

  async deleteCreditNote(id) {
    return await this.axios.delete(`/credit-notes/${id}`);
  }

  async getCreditNotesByDealer(dealerId, params = {}) {
    return await this.axios.get(`/credit-notes/dealer/${dealerId}`, { params });
  }

  async getCreditNotesByInvoice(invoiceId) {
    return await this.axios.get(`/credit-notes/invoice/${invoiceId}`);
  }

  async getReturnPriceReference(dealerId, productId) {
    return await this.axios.get("/credit-notes/price-reference", {
      params: { dealerId, productId }
    });
  }

  async getDealerAllowedProductsForCreditNote(dealerId) {
    return await this.axios.get(`/credit-notes/dealer-products/${dealerId}`);
  }

  async getDamagedReturns(params = {}) {
    return await this.axios.get("/credit-notes/damaged-returns", { params });
  }

  async updateDamagedReturnStatus(id, data) {
    return await this.axios.patch(`/credit-notes/damaged-returns/${id}`, data);
  }

  async getCreditNoteStats(params = {}) {
    return await this.axios.get("/credit-notes/stats", { params });
  }

  // Dealer Ledger API methods
  async createDealerLedgerEntry(data) {
    return await this.axios.post("/dealer-ledger", data);
  }

  async getAllDealerLedgerEntries(params = {}) {
    return await this.axios.get("/dealer-ledger", { params });
  }

  async getDealerLedgerByDealer(dealerId, params = {}) {
    return await this.axios.get(`/dealer-ledger/dealer/${dealerId}`, {
      params,
    });
  }

  async getDealerLedgerEntry(id) {
    return await this.axios.get(`/dealer-ledger/${id}`);
  }

  async updateDealerLedgerEntry(id, data) {
    return await this.axios.put(`/dealer-ledger/${id}`, data);
  }

  async deleteDealerLedgerEntry(id) {
    return await this.axios.delete(`/dealer-ledger/${id}`);
  }

  async getDealerLedgerStats(params = {}) {
    return await this.axios.get("/dealer-ledger/stats", { params });
  }

  async syncDealerLedgerEntries(dealerId) {
    return await this.axios.get(`/dealer-ledger/sync/${dealerId}`);
  }

  async sendDealerLedgerEmail(dealerId, data) {
    return await this.axios.post(`/dealer-ledger/send-email/${dealerId}`, data);
  }

  async getCombinedDealerLedger(dealerId, params = {}) {
    return await this.axios.get(`/dealer-ledger/combined/${dealerId}`, { params });
  }

  // Dealer Performance API methods
  async getDealerPerformance(params = {}) {
    return await this.axios.get("/dealer-performance", { params });
  }

  async getDealerPerformanceById(id) {
    return await this.axios.get(`/dealer-performance/${id}`);
  }

  async createDealerPerformance(data) {
    return await this.axios.post("/dealer-performance", data);
  }

  async updateDealerPerformance(id, data) {
    return await this.axios.put(`/dealer-performance/${id}`, data);
  }

  async deleteDealerPerformance(id) {
    return await this.axios.delete(`/dealer-performance/${id}`);
  }

  async generateDealerPerformance(data) {
    return await this.axios.post("/dealer-performance/generate", data);
  }

  async getDealerPerformanceStats(params = {}) {
    return await this.axios.get("/dealer-performance/stats", { params });
  }

  // Supplier Ledger Management Methods
  async getSupplierLedgerEntries(params = {}) {
    return await this.axios.get("/supplier-ledger", { params });
  }

  async getSupplierLedgerBySupplier(supplierId, params = {}) {
    return await this.axios.get(`/supplier-ledger/supplier/${supplierId}`, {
      params,
    });
  }

  async createSupplierLedgerEntry(ledgerData) {
    return await this.axios.post("/supplier-ledger", ledgerData);
  }

  async updateSupplierLedgerEntry(id, ledgerData) {
    return await this.axios.put(`/supplier-ledger/${id}`, ledgerData);
  }

  async deleteSupplierLedgerEntry(id) {
    return await this.axios.delete(`/supplier-ledger/${id}`);
  }

  async getSupplierLedgerSummary(supplierId) {
    return await this.axios.get(
      `/supplier-ledger/supplier/${supplierId}/summary`
    );
  }

  // Supplier Invoice Management Methods
  async getSupplierInvoices(params = {}) {
    return await this.axios.get("/supplier-invoices", { params });
  }

  async getSupplierInvoice(id) {
    return await this.axios.get(`/supplier-invoices/${id}`);
  }

  async createSupplierInvoice(supplierInvoiceData) {
    return await this.axios.post("/supplier-invoices", supplierInvoiceData);
  }

  async updateSupplierInvoice(id, supplierInvoiceData) {
    return await this.axios.put(
      `/supplier-invoices/${id}`,
      supplierInvoiceData
    );
  }

  async deleteSupplierInvoice(id) {
    return await this.axios.delete(`/supplier-invoices/${id}`);
  }

  async updateSupplierInvoiceStatus(id, statusData) {
    return await this.axios.patch(
      `/supplier-invoices/${id}/status`,
      statusData
    );
  }

  async getSupplierInvoiceStats(params = {}) {
    return await this.axios.get("/supplier-invoices/stats/summary", { params });
  }

  async getAvailableGRNs(params = {}) {
    return await this.axios.get("/supplier-invoices/available-grns", {
      params,
    });
  }

  // Note: Purchase discounts are calculated on the frontend using discount mappings
  // If backend endpoint is needed, uncomment below:
  // async calculatePurchaseDiscounts(data) {
  //   return await this.axios.post("/supplier-invoices/calculate-purchase-discounts", data);
  // }

  // Supplier Payment Management Methods
  async getSupplierPayments(params = {}) {
    return await this.axios.get("/supplier-payments", { params });
  }

  async getSupplierPayment(id) {
    return await this.axios.get(`/supplier-payments/${id}`);
  }

  async createSupplierPayment(paymentData) {
    return await this.axios.post("/supplier-payments", paymentData);
  }

  async updateSupplierPaymentStatus(id, statusData) {
    return await this.axios.put(`/supplier-payments/${id}/status`, statusData);
  }

  async getAvailableInvoicesForPayment(params = {}) {
    return await this.axios.get("/supplier-payments/available-invoices", {
      params,
    });
  }

  async getSupplierPaymentStats(params = {}) {
    return await this.axios.get("/supplier-payments/stats", { params });
  }

  async deleteSupplierPayment(id) {
    return await this.axios.delete(`/supplier-payments/${id}`);
  }

  // Dealer Payment Management Methods
  async getDealerPayments(params = {}) {
    return await this.axios.get("/dealer-payments", { params });
  }

  async getDealerPayment(id) {
    return await this.axios.get(`/dealer-payments/${id}`);
  }

  async createDealerPayment(paymentData) {
    return await this.axios.post("/dealer-payments", paymentData);
  }

  async updateDealerPaymentStatus(id, statusData) {
    return await this.axios.put(`/dealer-payments/${id}/status`, statusData);
  }

  async getAvailableDealerInvoicesForPayment(params = {}) {
    return await this.axios.get("/dealer-payments/available-invoices", {
      params,
    });
  }

  async getDealerPaymentStats(params = {}) {
    return await this.axios.get("/dealer-payments/stats", { params });
  }

  async deleteDealerPayment(id) {
    return await this.axios.delete(`/dealer-payments/${id}`);
  }

  // Get dealer outstanding balance
  async getDealerOutstanding(dealerId) {
    return await this.axios.get(`/dealers/${dealerId}/outstanding`);
  }

  // Get dealer credit approval history (last 30 days)
  async getDealerCreditApprovalHistory(dealerId) {
    return await this.axios.get(`/dealers/${dealerId}/credit-approval-history`);
  }

  // ==================== VOUCHER SYSTEM METHODS ====================
  
  // Bank Account Management
  async getBankAccounts(params = {}) {
    return await this.axios.get("/bank-accounts", { params });
  }

  async getBankAccount(id) {
    return await this.axios.get(`/bank-accounts/${id}`);
  }

  async createBankAccount(accountData) {
    return await this.axios.post("/bank-accounts", accountData);
  }

  async updateBankAccount(id, accountData) {
    return await this.axios.put(`/bank-accounts/${id}`, accountData);
  }

  async deleteBankAccount(id) {
    return await this.axios.delete(`/bank-accounts/${id}`);
  }

  async getCashAccount() {
    return await this.axios.get("/bank-accounts/cash-account");
  }

  async recalculateBankBalance(bankAccountId) {
    return await this.axios.post(`/bank-accounts/${bankAccountId}/recalculate`);
  }

  async recalculateCashBalance() {
    return await this.axios.post('/bank-accounts/recalculate-cash');
  }

  async updateCashAccount(accountData) {
    return await this.axios.put("/bank-accounts/cash-account", accountData);
  }

  // Voucher Management
  async createReceiptVoucher(voucherData, idempotencyKey) {
    if (!idempotencyKey) throw new Error('Receipt idempotency key is required');
    return await this.axios.post('/vouchers/receipt', voucherData, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  async createPaymentVoucher(voucherData) {
    return await this.axios.post("/vouchers/payment", voucherData);
  }

  async createContraVoucher(voucherData) {
    return await this.axios.post("/vouchers/contra", voucherData);
  }

  async getVouchers(params = {}) {
    return await this.axios.get("/vouchers", { params });
  }

  async getVoucher(id) {
    return await this.axios.get(`/vouchers/${id}`);
  }

  async cancelVoucher(id, cancelData) {
    return await this.axios.delete(`/vouchers/${id}`, { data: cancelData });
  }

  async getCashSplitPreview(amount, startDate) {
    return await this.axios.get("/vouchers/cash-split-preview", {
      params: { amount, startDate }
    });
  }

  async getUnadjustedVouchers(params = {}) {
    return await this.axios.get("/vouchers/unadjusted", { params });
  }

  async getBalances() {
    return await this.axios.get("/vouchers/balances");
  }

  // Payment Allocation Management
  async createPaymentAllocation(allocationData) {
    return await this.axios.post("/payment-allocations", allocationData);
  }

  async createPaymentAllocationBatch(batchData) {
    return await this.axios.post("/payment-allocations/batch", batchData);
  }

  async getPaymentAllocations(params = {}) {
    return await this.axios.get("/payment-allocations", { params });
  }

  async getPaymentAllocation(id) {
    return await this.axios.get(`/payment-allocations/${id}`);
  }

  async reversePaymentAllocation(id, reason) {
    return await this.axios.post(`/payment-allocations/${id}/reverse`, { reason });
  }

  async getOutstandingInvoices(params = {}) {
    return await this.axios.get("/payment-allocations/outstanding-invoices", { params });
  }

  async getUnadjustedPayments(params = {}) {
    return await this.axios.get("/payment-allocations/unadjusted-payments", { params });
  }

  async autoAllocatePayments(data) {
    return await this.axios.post("/payment-allocations/auto-allocate", data);
  }

  // ==================== END VOUCHER SYSTEM METHODS ====================

  // Debit Note Management Methods
  async getDebitNotes(params = {}) {
    return await this.axios.get("/debit-notes", { params });
  }

  async getDebitNote(id) {
    return await this.axios.get(`/debit-notes/${id}`);
  }

  async createDebitNote(debitNoteData) {
    return await this.axios.post("/debit-notes", debitNoteData);
  }

  async updateDebitNote(id, debitNoteData) {
    return await this.axios.put(`/debit-notes/${id}`, debitNoteData);
  }

  async deleteDebitNote(id) {
    return await this.axios.delete(`/debit-notes/${id}`);
  }

  async updateDebitNoteStatus(id, statusData) {
    return await this.axios.patch(`/debit-notes/${id}/status`, statusData);
  }

  async getDebitNoteStats(params = {}) {
    return await this.axios.get("/debit-notes/stats/summary", { params });
  }

  async getAvailableSupplierInvoices(params = {}) {
    return await this.axios.get("/debit-notes/available-invoices", { params });
  }

  // Reconciliation Methods
  async getSuppliersForReconciliation(params = {}) {
    return await this.axios.get("/reconciliation/suppliers", { params });
  }

  async getPurchaseOrdersForReconciliation(params = {}) {
    return await this.axios.get("/reconciliation/purchase-orders", { params });
  }

  async getGRNsForReconciliation(params = {}) {
    return await this.axios.get("/reconciliation/grns", { params });
  }

  async getSupplierInvoicesForReconciliation(params = {}) {
    return await this.axios.get("/reconciliation/supplier-invoices", {
      params,
    });
  }

  async getSupplierPaymentsForReconciliation(params = {}) {
    return await this.axios.get("/reconciliation/supplier-payments", {
      params,
    });
  }

  async performAutoReconciliation(data) {
    return await this.axios.post("/reconciliation/auto-reconcile", data);
  }

  async getReconciliationSummary(params = {}) {
    return await this.axios.get("/reconciliation/summary", { params });
  }

  // Profit Analysis Methods
  async getBillWiseProfitAnalysis(params = {}) {
    return await this.axios.get("/profit-analysis/bills", { params });
  }

  async getGroupedProfitAnalysis(params = {}) {
    return await this.axios.get("/profit-analysis/grouped", { params });
  }

  // Margin Analysis Methods
  async getMarginAnalysisByCategory(params = {}) {
    return await this.axios.get("/margin-analysis/category", { params });
  }

  async getMarginAnalysisByProduct(params = {}) {
    return await this.axios.get("/margin-analysis/product", { params });
  }

  async getGrossMarginTrend(params = {}) {
    return await this.axios.get("/margin-analysis/gross-margin-trend", {
      params,
    });
  }

  // Activity Logs methods
  async getActivityLogs(params = {}) {
    return await this.axios.get("/activity-logs", { params });
  }

  async getActivityLog(id) {
    return await this.axios.get(`/activity-logs/${id}`);
  }

  async getActivityLogStats(params = {}) {
    return await this.axios.get("/activity-logs/stats", { params });
  }

  async createActivityLog(data) {
    return await this.axios.post("/activity-logs", data);
  }

  async deleteActivityLog(id) {
    return await this.axios.delete(`/activity-logs/${id}`);
  }

  async cleanupOldLogs(daysToKeep = 90) {
    return await this.axios.post("/activity-logs/cleanup", { daysToKeep });
  }

  async clearAllActivityLogs() {
    return await this.axios.post("/activity-logs/clear-all");
  }

  // Download Logs methods
  async getDownloadLogs(params = {}) {
    return await this.axios.get("/download-logs", { params });
  }

  async getDownloadLog(id) {
    return await this.axios.get(`/download-logs/${id}`);
  }

  async getDownloadLogStats(params = {}) {
    return await this.axios.get("/download-logs/stats", { params });
  }

  async createDownloadLog(data) {
    return await this.axios.post("/download-logs", data);
  }

  async deleteDownloadLog(id) {
    return await this.axios.delete(`/download-logs/${id}`);
  }

  async cleanupOldDownloadLogs(daysToKeep = 90) {
    return await this.axios.post("/download-logs/cleanup", { daysToKeep });
  }

  async clearAllDownloadLogs() {
    return await this.axios.delete("/download-logs");
  }

  // Log statistics and cleanup methods
  async getLogStatistics() {
    return await this.axios.get("/activity-logs/statistics");
  }

  async manualLogCleanup(daysToKeep = 7) {
    return await this.axios.post("/activity-logs/cleanup-all", { daysToKeep });
  }

  // Price Deviation Report Methods
  async getPriceDeviationReport(params = {}) {
    return await this.axios.get("/reports/price-deviation", { params });
  }

  async getCreditDeviationReport(params = {}) {
    return await this.axios.get("/reports/credit-deviation", { params });
  }

  async getPaymentDeviationReport(params = {}) {
    return await this.axios.get("/reports/payment-deviation", { params });
  }

  async getDiscountDeviationReport(params = {}) {
    return await this.axios.get("/reports/discount-deviation", { params });
  }

  async getQuantityDeviationReport(params = {}) {
    return await this.axios.get("/reports/quantity-deviation", { params });
  }

  // Health check method for debugging
  async checkServerHealth() {
    try {
      console.log("🏥 Checking server health...");
      const response = await this.axios.get("/");
      console.log("✅ Server health check successful:", response);
      return response;
    } catch (error) {
      console.error("❌ Server health check failed:", error.message);
      throw error;
    }
  }

  // Notification Methods
  async createNotification(notificationData) {
    return await this.axios.post("/notifications", notificationData);
  }

  async sendDealerNotification(dealerId, notificationData) {
    // Try the dealer-specific endpoint first
    try {
      return await this.axios.post(
        `/notifications/dealer/${dealerId}`,
        notificationData
      );
    } catch (error) {
      // If dealer-specific endpoint doesn't exist, try general notifications endpoint with dealerId in body
      if (
        error.response?.status === 404 ||
        error.message?.includes("not found")
      ) {
        console.log(
          "⚠️ Dealer-specific notification endpoint not found, trying general endpoint..."
        );
        return await this.axios.post("/notifications", {
          ...notificationData,
          dealer: dealerId, // Include dealerId in the body
          dealerId: dealerId, // Also include as dealerId for compatibility
        });
      }
      throw error;
    }
  }

  // Support Chat Conversation Methods
  async getChatConversations(params = {}) {
    return await this.axios.get("/support/chat/conversations", { params });
  }

  async getChatConversation(conversationId) {
    return await this.axios.get(
      `/support/chat/conversations/${conversationId}`
    );
  }

  async getChatMessages(conversationId) {
    return await this.axios.get(
      `/support/chat/conversations/${conversationId}/messages`
    );
  }

  async sendChatMessage(conversationId, message, type = "text") {
    return await this.axios.post(
      `/support/chat/conversations/${conversationId}/messages`,
      {
        message,
        type,
      }
    );
  }

  async markConversationResolved(conversationId) {
    return await this.axios.patch(
      `/support/chat/conversations/${conversationId}/resolve`
    );
  }

  async createCreditNoteFromConversation(conversationId, creditNoteData) {
    return await this.axios.post(
      `/support/chat/conversations/${conversationId}/create-credit-note`,
      creditNoteData
    );
  }

  // Route Plan Management Methods (Admin)
  async getRoutePlans(params = {}) {
    return await this.axios.get("/se/route-plan/admin/all", { params });
  }

  async getRoutePlan(id) {
    return await this.axios.get(`/se/route-plan/admin/${id}`);
  }

  async createRoutePlan(routePlanData) {
    return await this.axios.post("/se/route-plan/admin/create", routePlanData);
  }

  async updateRoutePlan(id, routePlanData) {
    return await this.axios.put(`/se/route-plan/admin/${id}`, routePlanData);
  }

  async deleteRoutePlan(id) {
    return await this.axios.delete(`/se/route-plan/admin/${id}`);
  }

  // Product Recommendations
  async getProductRecommendations(params) {
    return await this.axios.get("/product-recommendations", { params });
  }

  async createProductRecommendation(data) {
    return await this.axios.post("/product-recommendations", data);
  }

  async updateProductRecommendation(id, data) {
    return await this.axios.put(`/product-recommendations/${id}`, data);
  }

  async deleteProductRecommendation(id) {
    return await this.axios.delete(`/product-recommendations/${id}`);
  }

  async completeProductRecommendation(id) {
    return await this.axios.patch(`/product-recommendations/${id}/complete`);
  }

  async dismissProductRecommendation(id) {
    return await this.axios.patch(`/product-recommendations/${id}/dismiss`);
  }

  // Invoice Print Templates
  async getInvoicePrintTemplates() {
    return await this.axios.get("/invoice-print-templates");
  }

  async getInvoicePrintTemplate(id) {
    return await this.axios.get(`/invoice-print-templates/${id}`);
  }

  async getDefaultInvoicePrintTemplate() {
    return await this.axios.get("/invoice-print-templates/default");
  }

  async createInvoicePrintTemplate(data) {
    return await this.axios.post("/invoice-print-templates", data);
  }

  async updateInvoicePrintTemplate(id, data) {
    return await this.axios.put(`/invoice-print-templates/${id}`, data);
  }

  async deleteInvoicePrintTemplate(id) {
    return await this.axios.delete(`/invoice-print-templates/${id}`);
  }

  // Generic HTTP methods for flexibility
  async get(url, config = {}) {
    return await this.axios.get(url, config);
  }

  // Sales Analytics Methods
  async getProductSalesAnalytics(params = {}) {
    return await this.axios.get("/sales-analytics/products", { params });
  }

  async getDetailedProductSalesAnalytics(params = {}) {
    return await this.axios.get("/sales-analytics/product-details", { params });
  }

  async post(url, data = {}, config = {}) {
    return await this.axios.post(url, data, config);
  }

  async put(url, data = {}, config = {}) {
    return await this.axios.put(url, data, config);
  }

  async patch(url, data = {}, config = {}) {
    return await this.axios.patch(url, data, config);
  }

  async delete(url, config = {}) {
    return await this.axios.delete(url, config);
  }

  // ===== PURCHASE WISHLIST METHODS =====
  async getPurchaseWishlists(params = {}) {
    return await this.axios.get("/purchase-wishlists", { params });
  }

  async getPurchaseWishlist(id) {
    return await this.axios.get(`/purchase-wishlists/${id}`);
  }

  async createPurchaseWishlist(data) {
    return await this.axios.post("/purchase-wishlists", data);
  }

  async updatePurchaseWishlist(id, data) {
    return await this.axios.put(`/purchase-wishlists/${id}`, data);
  }

  async deletePurchaseWishlist(id) {
    return await this.axios.delete(`/purchase-wishlists/${id}`);
  }

  async addToWishlist(wishlistId, items) {
    return await this.axios.post(`/purchase-wishlists/${wishlistId}/items`, { items });
  }

  async addItemToWishlist(wishlistId, item) {
    // Helper function to add a single item to wishlist
    return await this.addToWishlist(wishlistId, [item]);
  }

  async removeFromWishlist(wishlistId, itemId) {
    return await this.axios.delete(`/purchase-wishlists/${wishlistId}/items/${itemId}`);
  }

  async updateWishlistItem(wishlistId, itemId, data) {
    return await this.axios.put(`/purchase-wishlists/${wishlistId}/items/${itemId}`, data);
  }

  // Journal Voucher
  async getJournalVouchers(params = {}) {
    return await this.axios.get('/journal-vouchers', { params });
  }

  async createJournalVoucher(data) {
    return await this.axios.post('/journal-vouchers', data);
  }

  async getJournalVoucherById(id) {
    return await this.axios.get(`/journal-vouchers/${id}`);
  }

  async cancelJournalVoucher(id, data) {
    return await this.axios.patch(`/journal-vouchers/${id}/cancel`, data);
  }

  // Account Master
  async getAccountMaster(params = {}) {
    return await this.axios.get('/account-master', { params });
  }

  async createAccountMaster(data) {
    return await this.axios.post('/account-master', data);
  }

  async updateAccountMaster(id, data) {
    return await this.axios.put(`/account-master/${id}`, data);
  }

  async deleteAccountMaster(id) {
    return await this.axios.delete(`/account-master/${id}`);
  }

  // Service Charge Master
  async getAllServiceCharges(params = {}) {
    return await this.axios.get("/service-charges", { params });
  }

  async getServiceChargeById(id) {
    return await this.axios.get(`/service-charges/${id}`);
  }

  async createServiceCharge(data) {
    return await this.axios.post("/service-charges", data);
  }

  async updateServiceCharge(id, data) {
    return await this.axios.put(`/service-charges/${id}`, data);
  }

  async deleteServiceCharge(id) {
    return await this.axios.delete(`/service-charges/${id}`);
  }

  async toggleServiceChargeStatus(id) {
    return await this.axios.patch(`/service-charges/${id}/toggle-status`);
  }
}

const apiService = new ApiService();
export default apiService;
