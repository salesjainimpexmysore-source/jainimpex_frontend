import apiService from './api.js';

export const balanceSheetService = {
  // Generate balance sheet
  generateBalanceSheet: async (params = {}) => {
    try {
      
      const response = await apiService.axios.get('/balance-sheet/generate', {
        params: {
          asOfDate: params.asOfDate || new Date().toISOString().split('T')[0],
          financialYear: params.financialYear || ''
        }
      });
      
      return response;
    } catch (error) {
      console.error('❌ Balance sheet API error:', error);
      console.error('❌ Error response:', error.response?.data);
      console.error('❌ Error status:', error.response?.status);
      throw error;
    }
  },

  // Export balance sheet
  exportBalanceSheet: async (format, data) => {
    try {
      const response = await apiService.axios.post('/balance-sheet/export', 
        { format, data },
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error) {
      console.error('Error exporting balance sheet:', error);
      throw error;
    }
  },

  // Get comparison
  getComparison: async (params) => {
    try {
      const response = await apiService.axios.get('/balance-sheet/comparison', { params });
      return response;
    } catch (error) {
      console.error('Error getting comparison:', error);
      throw error;
    }
  },

  // ── Financial Year Closing (opening balance carry-forward) ──

  // List all closed financial years
  getFinancialYearClosings: async () => {
    try {
      const response = await apiService.axios.get('/balance-sheet/closings');
      return response;
    } catch (error) {
      console.error('Error getting financial year closings:', error);
      throw error;
    }
  },

  // Close a financial year (snapshot closing balances → next year opening)
  closeFinancialYear: async (financialYear, notes = '') => {
    try {
      const response = await apiService.axios.post('/balance-sheet/close-year', { financialYear, notes });
      return response;
    } catch (error) {
      console.error('Error closing financial year:', error);
      throw error;
    }
  },

  // Reopen a closed financial year (kept for audit; status → Reopened)
  reopenFinancialYear: async (financialYear, reopenReason = '') => {
    try {
      const response = await apiService.axios.delete(`/balance-sheet/close-year/${financialYear}`, {
        data: { reopenReason }
      });
      return response;
    } catch (error) {
      console.error('Error reopening financial year:', error);
      throw error;
    }
  },

  // Check whether a date falls in a locked (closed) period + list closed periods
  getPeriodStatus: async (date) => {
    try {
      const response = await apiService.axios.get('/balance-sheet/period-status', {
        params: date ? { date } : {}
      });
      return response;
    } catch (error) {
      console.error('Error getting period status:', error);
      throw error;
    }
  },

  // V2 Balance Sheet with drill-down (Tally-style)
  getBalanceSheetV2: async (params = {}) => {
    try {
      const response = await apiService.axios.get('/balance-sheet/v2', { params });
      return response;
    } catch (error) {
      console.error('Error getting balance sheet V2:', error);
      throw error;
    }
  }
};

export default balanceSheetService;
