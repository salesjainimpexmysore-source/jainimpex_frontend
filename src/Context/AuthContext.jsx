// // context/AuthContext.jsx
// import React, { createContext, useContext, useState, useEffect } from "react";

// const AuthContext = createContext();

// export const useAuth = () => {
//   const context = useContext(AuthContext);
//   if (!context) {
//     throw new Error("useAuth must be used within an AuthProvider");
//   }
//   return context;
// };

// export const AuthProvider = ({ children }) => {
//   const [user, setUser] = useState(null);
//   const [loading, setLoading] = useState(true);

//   // Mock user database - Replace with real API calls
//   const mockUsers = [
//     {
//       id: 1,
//       username: "superadmin",
//       password: "super123",
//       role: "super_admin",
//       name: "Super Administrator",
//       permissions: ["all"],
//       assignedRegions: [],
//       canAssignRoles: true,
//     },
//     {
//       id: 2,
//       username: "admin",
//       password: "admin123",
//       role: "admin",
//       name: "System Administrator",
//       permissions: [
//         "masters",
//         "sales",        
//         "purchase",    
//         "finance",    
//         "hrms",
//       ],
//       assignedRegions: ["all"],
//       canAssignRoles: false,
//     },
//     {
//       id: 3,
//       username: "subadmin",
//       password: "sub123",
//       role: "sub_admin",
//       name: "Sub Administrator",
//       permissions: [
//         "purchase",
//         "sales_tracking",
//         "approvals",
//         "reports_limited",
//         "expense_claims",
//       ],
//       assignedRegions: ["North Zone", "Central Zone"],
//       canAssignRoles: false,
//     },
//   {
//   id: 4,
//   username: "purchasemanager",
//   password: "pm123",
//   role: "purchase_manager",
//   name: "Purchase Manager",
//   permissions: [
//     "purchase",
//     "supplier_management",
//     "sales",
//     "sales_tracking",
//     "inventory"
//   ],
//   assignedRegions: ["all"],
//   canAssignRoles: false,
// },

//      {
//       id: 5,
//       username: "hrmanager",
//       password: "hr123",
//       role: "hr_manager",
//       name: "HR Manager",
//       permissions: [
//         "purchase",
//         "supplier_management",
//         "inventory",
//         "reports_limited"
//       ],
//       assignedRegions: ["all"],
//       canAssignRoles: false,
//     },
//   ];

//   // Check if user is already logged in (from localStorage)
//   useEffect(() => {
//     const savedUser = localStorage.getItem("jainimpex_user");
//     if (savedUser) {
//       try {
//         setUser(JSON.parse(savedUser));
//       } catch (error) {
//         console.error("Error parsing saved user:", error);
//         localStorage.removeItem("jainimpex_user");
//       }
//     }
//     setLoading(false);
//   }, []);

//   const login = async (username, password) => {
//     try {
//       // Simulate API call delay
//       await new Promise((resolve) => setTimeout(resolve, 1000));

//       const foundUser = mockUsers.find(
//         (u) => u.username === username && u.password === password
//       );

//       if (!foundUser) {
//         throw new Error("Invalid credentials");
//       }

//       // Remove password from user object before storing
//       const { password: _, ...userWithoutPassword } = foundUser;

//       setUser(userWithoutPassword);
//       localStorage.setItem(
//         "jainimpex_user",
//         JSON.stringify(userWithoutPassword)
//       );

//       return { success: true, user: userWithoutPassword };
//     } catch (error) {
//       return { success: false, error: error.message };
//     }
//   };

//   const logout = () => {
//     setUser(null);
//     localStorage.removeItem("jainimpex_user");
//   };

//   const hasPermission = (permission) => {
//     if (!user) return false;
//     if (user.role === "super_admin") return true;
//     return (
//       user.permissions.includes(permission) || user.permissions.includes("all")
//     );
//   };

//   const getRoutePermissions = () => {
//   return {
//     // Master Management
//     "masters": ["masters"],
//     "masters-products": ["masters"],
//     "masters-categories": ["masters"],
//     "masters-price-tiers": ["masters"],
//     "masters-dealers": ["masters", "dealers"],
//     "masters-suppliers": ["masters", "supplier_management"],
//     "masters-employees": ["masters", "hrms"],
    
//     // Sales & Purchase
//     "sales-purchase": ["sales", "purchase"],
//     "sales-order-dashboard": ["sales", "sales_tracking"],
//     "dealer-discounts": ["sales"],
//     "po-management": ["purchase", "supplier_management"],
//     "grn-entry": ["purchase", "inventory"],
//     "invoicing-dispatch": ["sales"],
    
//     // Finance & Accounts
//     "finance-accounts": ["finance"],
//     "customer-ledger": ["finance"],
//     "credit-days-monitoring": ["finance"],
//     "supplier-ledger": ["finance"],
//     "cheque-management": ["finance"],
//     "auto-reconciliation": ["finance"],
    
//     // HRMS
//     "hrms-admin": ["hrms"],
//     "geo-attendance": ["hrms"],
//     "shift-mapping": ["hrms"],
//     "salary-processing": ["hrms"],
//     "daily-wage-workers": ["hrms"],
//     "overtime-calculation": ["hrms"],
    
//     // Supplier Management
//     "supplier": ["supplier_management"],
//     "scheme-analysis": ["supplier_management"],
//     "purchase-entry": ["supplier_management", "purchase"],
//     "supplier-scheme": ["supplier_management"],
//     "claim-submission": ["supplier_management"],
//     "reconciliation-tracker": ["supplier_management", "finance"],
    
//     // Inventory & Warehouse
//     "warehouse-inventory": ["inventory"],
//     "warehouse-master": ["inventory"],
//     "stock-transfer": ["inventory"],
//     "realtime-stock": ["inventory"],
//     "damaged-goods": ["inventory"],
    
//     // Expense Management
//     "expense-management": ["expenses", "expense_claims"],
//     "expense-head-master": ["expenses"],
//     "claim-approval": ["expense_claims"],
//     "document-verification": ["expense_claims"],
    
//     // Reports
//     "reports-logs": ["reports", "reports_limited"],
//     "activity-logs": ["reports", "reports_limited"],
//     "download-logs": ["reports", "reports_limited"],
//     "dealer-performance": ["reports", "reports_limited"],
//     "profit-analysis": ["reports", "reports_limited"],
    
//     // Dealers (Sub Admin)
//     "dealers": ["dealers"],
//   };
// };

//   // Helper function to check if user can access a specific route
//   const canAccessRoute = (routeKey) => {
//     if (!user) return false;
//     if (user.role === "super_admin") return true;
    
//     const routePermissions = getRoutePermissions()[routeKey];
//     if (!routePermissions) return false;
    
//     return routePermissions.some(permission => hasPermission(permission));
//   };

//   const value = {
//     user,
//     loading,
//     login,
//     logout,
//     hasPermission,
//     getRoutePermissions,
//     // canAccessRoute,
//     isAuthenticated: !!user,
//     isSuperAdmin: user?.role === "super_admin",
//     isAdmin: user?.role === "admin",
//     isSubAdmin: user?.role === "sub_admin",
//     isPurchaseManager: user?.role === "purchase_manager",
//   };

//   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
// };



// Context/AuthContext.jsx
import React, { createContext, useState, useContext, useEffect } from 'react';
import apiService from '../services/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(sessionStorage.getItem('token'));
  const [serverOnline, setServerOnline] = useState(true);

  useEffect(() => {
    checkServerHealth();
  }, []);

  const checkServerHealth = async () => {
    try {
      const healthCheck = await apiService.checkServerHealth();
      setServerOnline(healthCheck.success);
      
      if (healthCheck.success) {
        await checkAuthStatus();
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Server health check failed:', error);
      setServerOnline(false);
      setLoading(false);
    }
  };

  const checkAuthStatus = async () => {
    try {
      const storedToken = sessionStorage.getItem('token');
      if (storedToken) {
        // Set token in API service first
        apiService.setToken(storedToken);
        
        try {
          const response = await apiService.getCurrentUser();
          
          if (response.success) {
            setUser(response.user);
            sessionStorage.setItem('jainimpex_user', JSON.stringify(response.user));
            setToken(storedToken);
            setServerOnline(true);
          } else {
            // Only clear token if explicitly invalid (not just network error)
            console.log('Token validation failed, clearing storage');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('jainimpex_user');
            setToken(null);
            apiService.setToken(null);
            setUser(null);
          }
        } catch (apiError) {
          console.error('Auth check API error:', apiError);
          
          // Only clear token on explicit authentication errors (401, 403)
          if (apiError.message.includes('401') || 
              apiError.message.includes('403') ||
              apiError.message.includes('Not authorized') ||
              apiError.message.includes('Invalid token')) {
            console.log('Clearing invalid token due to auth error');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('jainimpex_user');
            setToken(null);
            apiService.setToken(null);
            setUser(null);
          } else {
            // For network errors or other issues, keep the token and try to restore user from localStorage
            console.log('Network error during auth check, keeping token and attempting to restore user');
            setServerOnline(false);
            
            // Try to restore user from sessionStorage as fallback
            const savedUser = sessionStorage.getItem('jainimpex_user');
            if (savedUser) {
              try {
                const parsedUser = JSON.parse(savedUser);
                setUser(parsedUser);
                setToken(storedToken);
                console.log('User restored from sessionStorage cache');
              } catch (parseError) {
                console.error('Failed to parse saved user:', parseError);
                sessionStorage.removeItem('jainimpex_user');
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      setServerOnline(false);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password, company) => {
    try {
      // Don't set loading here - let the Login component handle its own loading state
      // setLoading(true); // REMOVED - this was causing Login component to remount
      
      if (!company) {
        return { 
          success: false, 
          error: 'Company selection is required. Please go back and select a company.' 
        };
      }
      
      console.log('🔐 AuthContext: Logging in with company:', company);
      const response = await apiService.login(email, password, company);

      if (response.success) {
        setUser(response.user);
        setToken(response.token);
        setServerOnline(true);
        sessionStorage.setItem('token', response.token);
        // Save user data as backup for offline/network error scenarios
        sessionStorage.setItem('jainimpex_user', JSON.stringify(response.user));
        // Save company
        localStorage.setItem('selectedCompany', company);
        window.dispatchEvent(new Event('company-changed'));
        apiService.setToken(response.token);
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Login failed' };
      }
    } catch (error) {
      console.error('Login error:', error);
      
      if (error.message.includes('Cannot connect to server') || 
          error.message.includes('Network error')) {
        setServerOnline(false);
        return { 
          success: false, 
          error: 'Cannot connect to server. Please check your internet connection.' 
        };
      }
      
      // Handle specific error messages
      let errorMessage = 'Login failed. Please try again.';
      
      // Check if error has response data with message
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message.includes('Invalid credentials')) {
        errorMessage = 'Invalid email/username or password. Please check your credentials.';
      } else if (error.message.includes('User not found')) {
        errorMessage = 'No account found with this email or username.';
      } else if (error.message.includes('deactivated')) {
        errorMessage = 'Your account has been deactivated. Please contact administrator.';
      } else if (error.message.includes('401')) {
        errorMessage = 'Invalid email or password. Please check your credentials.';
      } else if (error.message.includes('timeout')) {
        errorMessage = 'Request timeout. Please try again.';
      } else if (error.message) {
        // Use the error message directly if it exists
        errorMessage = error.message;
      }
      
      return { 
        success: false, 
        error: errorMessage
      };
    }
    // Removed finally block that was setting loading to false
  };

  const logout = async () => {
    try {
      if (serverOnline && token) {
        await apiService.logout();
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear local state regardless of API call success
      setUser(null);
      setToken(null);
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('jainimpex_user');
      apiService.setToken(null);
    }
  };

  const updateUser = (userData) => {
    setUser(userData);
    if (userData) {
      sessionStorage.setItem('jainimpex_user', JSON.stringify(userData));
    } else {
      sessionStorage.removeItem('jainimpex_user');
    }
  };

  const retryConnection = async () => {
    setLoading(true);
    await checkServerHealth();
  };

  // Enhanced permission checking based on actual permissions from backend
  const hasPermission = (permission) => {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  
  // Check if user has the specific permission, wildcard, or bare module access (matches backend)
  const moduleName = permission.split('.')[0];
  const hasAccess = user.permissions?.includes(permission) || 
                   user.permissions?.includes('*') ||
                   user.permissions?.includes(`${moduleName}.*`) ||
                   user.permissions?.includes(moduleName);
  
  // Only log in development for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log(`Permission check for ${permission}:`, hasAccess, 'User permissions:', user.permissions);
  }
  return hasAccess;
};

  const hasAnyPermission = (permissions = []) => {
    if (!Array.isArray(permissions)) return false;
    return permissions.some(permission => hasPermission(permission));
  };

  // Check if user can access a module based on permissions
  const canAccessModule = (modulePermissions) => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return hasAnyPermission(modulePermissions);
  };

  const value = {
    user,
    token,
    login,
    logout,
    loading,
    updateUser,
    checkAuthStatus,
    hasPermission,
    hasAnyPermission,
    canAccessModule,
    serverOnline,
    retryConnection,
    isAuthenticated: !!user,
    isSuperAdmin: user?.role === 'super_admin',
    isAdmin: user?.role === 'admin',
    isSubAdmin: user?.role === 'sub_admin',
    isPurchaseManager: user?.role === 'purchase_manager',
    isHRManager: user?.role === 'hr_manager',
    isSalesManager: user?.role === 'sales_manager',
    isFinanceManager: user?.role === 'finance_manager',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;