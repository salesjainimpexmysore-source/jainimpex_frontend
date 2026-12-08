import apiService from './api';

// Get base URL for production deployment - similar to api.js
const DEVELOPMENT_API_URL = "http://localhost:5000";
// const PRODUCTION_API_URL = "https://jainimpexcrmbackend.onrender.com";
const PRODUCTION_API_URL = "https://api.jainimpexmysuru.com";

const getBaseURL = () => {
  // Check if we're in production (Netlify deployment)
  if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    console.log('🌐 Production environment detected, using:', PRODUCTION_API_URL);
    return PRODUCTION_API_URL;
  }
  
  // Check for environment variable
  if (
    typeof process !== "undefined" &&
    process.env &&
    process.env.REACT_APP_API_URL
  ) {
    console.log('🔧 Environment variable detected, using:', process.env.REACT_APP_API_URL);
    return process.env.REACT_APP_API_URL;
  }

  // Default to development for localhost
  console.log('🏠 Development environment detected, using:', DEVELOPMENT_API_URL);
  return DEVELOPMENT_API_URL;
};

// Expense Types API
export const expenseTypeAPI = {
  getAll: (params = {}) => apiService.getExpenseTypes(params),
  create: (data) => apiService.createExpenseType(data),
  update: (id, data) => apiService.updateExpenseType(id, data),
  delete: (id) => apiService.deleteExpenseType(id),
};

// Claim Types API
export const claimTypeAPI = {
  getAll: (params = {}) => apiService.getClaimTypes(params),
  create: (data) => apiService.createClaimType(data),
  update: (id, data) => apiService.updateClaimType(id, data),
  delete: (id) => apiService.deleteClaimType(id),
};

// Expenses API
export const expenseAPI = {
  getAll: (params = {}) => apiService.getExpenses(params),
  getById: (id) => apiService.getExpense(id),
  create: (data) => {
    const formData = new FormData();
    Object.keys(data).forEach(key => {
      if (key === 'document' && data[key]) {
        formData.append('document', data[key]);
      } else if (data[key] !== null && data[key] !== undefined) {
        formData.append(key, data[key]);
      }
    });
    return apiService.createExpense(formData);
  },
  update: (id, data) => {
    const formData = new FormData();
    Object.keys(data).forEach(key => {
      if (key === 'document' && data[key]) {
        formData.append('document', data[key]);
      } else if (data[key] !== null && data[key] !== undefined) {
        formData.append(key, data[key]);
      }
    });
    return apiService.updateExpense(id, formData);
  },
  delete: (id) => apiService.deleteExpense(id),
  getStats: (params = {}) => apiService.getExpenseStats(params),
};

// Claims API
export const claimAPI = {
  getAll: (params = {}) => apiService.getClaims(params),
  getById: (id) => apiService.getClaim(id),
  create: (data) => {
    const formData = new FormData();
    Object.keys(data).forEach(key => {
      if (key === 'document' && data[key]) {
        formData.append('document', data[key]);
      } else if (data[key] !== null && data[key] !== undefined) {
        formData.append(key, data[key]);
      }
    });
    return apiService.createClaim(formData);
  },
  update: (id, data) => {
    const formData = new FormData();
    Object.keys(data).forEach(key => {
      if (key === 'document' && data[key]) {
        formData.append('document', data[key]);
      } else if (data[key] !== null && data[key] !== undefined) {
        formData.append(key, data[key]);
      }
    });
    return apiService.updateClaim(id, formData);
  },
  approve: (id, data) => apiService.approveClaim(id, data),
  updatePayment: (id, data) => apiService.updateClaimPayment(id, data),
  delete: (id) => apiService.deleteClaim(id),
  getStats: (params = {}) => apiService.getClaimStats(params),
};

// Export base URL function for document viewing
export { getBaseURL };