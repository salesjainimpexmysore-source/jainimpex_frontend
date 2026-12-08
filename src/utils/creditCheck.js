/**
 * Credit Check Utility
 * Centralized credit limit checking for all transaction screens
 */

import apiService from '../services/api';

/**
 * Check if dealer can create a transaction with given amount
 * @param {string} dealerId - Dealer ID
 * @param {number} additionalAmount - Amount to be added to outstanding (default: 0)
 * @returns {Promise<Object>} Credit check result
 */
export const checkDealerCredit = async (dealerId, additionalAmount = 0) => {
  try {
    // Fetch dealer credit status
    const response = await apiService.getDealerCreditStatus(dealerId);
    
    if (!response.success) {
      return {
        allowed: false,
        reason: 'Failed to check credit status. Please try again.',
        creditStatus: null,
        paymentStatus: null
      };
    }
    
    const { creditStatus, paymentStatus } = response.data;
    const newOutstanding = creditStatus.currentOutstanding + additionalAmount;
    
    // Check if order can be created based on payment status
    if (!paymentStatus.canCreateOrder) {
      return {
        allowed: false,
        reason: paymentStatus.blockReason || 'Cannot create order due to payment issues.',
        creditStatus,
        paymentStatus,
        severity: 'error'
      };
    }
    
    // Check if new amount would exceed limit
    if (newOutstanding > creditStatus.creditLimit) {
      const exceededBy = newOutstanding - creditStatus.creditLimit;
      return {
        allowed: false,
        reason: `This transaction would exceed credit limit by ₹${exceededBy.toLocaleString()}`,
        details: {
          creditLimit: creditStatus.creditLimit,
          currentOutstanding: creditStatus.currentOutstanding,
          transactionAmount: additionalAmount,
          newOutstanding: newOutstanding,
          exceededBy: exceededBy
        },
        creditStatus,
        paymentStatus,
        severity: 'error'
      };
    }
    
    // Check if approaching limit (>80%)
    const utilizationPercent = (newOutstanding / creditStatus.creditLimit) * 100;
    if (utilizationPercent > 80) {
      return {
        allowed: true,
        warning: `This transaction will use ${utilizationPercent.toFixed(1)}% of credit limit`,
        details: {
          creditLimit: creditStatus.creditLimit,
          currentOutstanding: creditStatus.currentOutstanding,
          transactionAmount: additionalAmount,
          newOutstanding: newOutstanding,
          utilizationPercent: utilizationPercent
        },
        creditStatus,
        paymentStatus,
        severity: 'warning'
      };
    }
    
    // All checks passed
    return {
      allowed: true,
      creditStatus,
      paymentStatus,
      severity: 'success'
    };
    
  } catch (error) {
    console.error('Credit check error:', error);
    return {
      allowed: false,
      reason: 'Error checking credit status: ' + error.message,
      creditStatus: null,
      paymentStatus: null,
      severity: 'error'
    };
  }
};

/**
 * Format credit check message for user display
 * @param {Object} creditCheck - Result from checkDealerCredit
 * @returns {string} Formatted message
 */
export const formatCreditCheckMessage = (creditCheck) => {
  if (!creditCheck.allowed) {
    let message = creditCheck.reason;
    
    if (creditCheck.details) {
      message += `\n\n`;
      message += `Credit Limit: ₹${creditCheck.details.creditLimit.toLocaleString()}\n`;
      message += `Current Outstanding: ₹${creditCheck.details.currentOutstanding.toLocaleString()}\n`;
      message += `Transaction Amount: ₹${creditCheck.details.transactionAmount.toLocaleString()}\n`;
      message += `New Outstanding: ₹${creditCheck.details.newOutstanding.toLocaleString()}\n`;
      
      if (creditCheck.details.exceededBy) {
        message += `\nExceeded By: ₹${creditCheck.details.exceededBy.toLocaleString()}`;
      }
    }
    
    return message;
  }
  
  if (creditCheck.warning) {
    let message = creditCheck.warning;
    
    if (creditCheck.details) {
      message += `\n\n`;
      message += `Credit Limit: ₹${creditCheck.details.creditLimit.toLocaleString()}\n`;
      message += `Current Outstanding: ₹${creditCheck.details.currentOutstanding.toLocaleString()}\n`;
      message += `Transaction Amount: ₹${creditCheck.details.transactionAmount.toLocaleString()}\n`;
      message += `New Outstanding: ₹${creditCheck.details.newOutstanding.toLocaleString()}\n`;
      message += `Utilization: ${creditCheck.details.utilizationPercent.toFixed(1)}%`;
    }
    
    return message;
  }
  
  return 'Credit check passed';
};

/**
 * Show credit check alert to user
 * @param {Object} creditCheck - Result from checkDealerCredit
 * @param {Function} onProceed - Callback if user wants to proceed despite warning
 * @returns {Promise<boolean>} True if can proceed, false otherwise
 */
export const showCreditCheckAlert = async (creditCheck, onProceed = null) => {
  const message = formatCreditCheckMessage(creditCheck);
  
  if (!creditCheck.allowed) {
    alert(message);
    return false;
  }
  
  if (creditCheck.warning && onProceed) {
    const proceed = window.confirm(message + '\n\nDo you want to proceed?');
    if (proceed && onProceed) {
      onProceed();
    }
    return proceed;
  }
  
  return true;
};

export default {
  checkDealerCredit,
  formatCreditCheckMessage,
  showCreditCheckAlert
};
