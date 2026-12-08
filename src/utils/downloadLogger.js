import apiService from '../services/api.js';

// Utility function to log downloads
export const logDownload = async (module, reportName, reportType = 'EXCEL', fileSize = 0, additionalData = {}) => {
  try {
    // Try multiple ways to get user info
    let userInfo = null;
    
    // Try different localStorage keys
    const possibleKeys = ['userInfo', 'jainimpex_user', 'user', 'currentUser'];
    for (const key of possibleKeys) {
      const stored = localStorage.getItem(key);
      if (stored) {
        try {
          userInfo = JSON.parse(stored);
          if (userInfo && (userInfo._id || userInfo.id)) {
            break;
          }
        } catch (e) {
          console.warn(`Failed to parse ${key}:`, e);
        }
      }
    }
    
    // If no user info found, create a fallback
    if (!userInfo || (!userInfo._id && !userInfo.id)) {
      console.warn('No user info found for download logging, using fallback');
      userInfo = {
        _id: '507f1f77bcf86cd799439011', // Valid ObjectId format
        username: 'Unknown User',
        name: 'Unknown User'
      };
    }

    // Ensure user ID is a valid ObjectId format (24 character hex string)
    let userId = userInfo._id || userInfo.id || '507f1f77bcf86cd799439011';
    
    // If it's a number, convert to ObjectId format
    if (typeof userId === 'number') {
      // Convert number to a valid ObjectId format
      userId = '507f1f77bcf86cd799439011';
    }
    
    // If it's not a valid ObjectId format, use fallback
    if (typeof userId !== 'string' || userId.length !== 24) {
      userId = '507f1f77bcf86cd799439011';
    }

    const logData = {
      user: userId,
      username: userInfo.username || userInfo.name || 'Unknown User',
      reportName: reportName,
      module: module,
      reportType: reportType,
      fileSize: fileSize,
      downloadUrl: window.location.pathname,
      filters: additionalData.filters || {},
      ipAddress: additionalData.ipAddress || '',
      userAgent: navigator.userAgent,
      status: 'SUCCESS',
    };


    // Don't await to avoid slowing down the download
    apiService.createDownloadLog(logData).catch((error) => {
      console.error('Failed to log download:', error);
    });
  } catch (error) {
    console.error('Download logging error:', error);
  }
};

// Utility function to log failed downloads
export const logFailedDownload = async (module, reportName, error, additionalData = {}) => {
  try {
    // Try multiple ways to get user info
    let userInfo = null;
    
    // Try different localStorage keys
    const possibleKeys = ['userInfo', 'jainimpex_user', 'user', 'currentUser'];
    for (const key of possibleKeys) {
      const stored = localStorage.getItem(key);
      if (stored) {
        try {
          userInfo = JSON.parse(stored);
          if (userInfo && (userInfo._id || userInfo.id)) {
            break;
          }
        } catch (e) {
          console.warn(`Failed to parse ${key}:`, e);
        }
      }
    }
    
    // If no user info found, create a fallback
    if (!userInfo || (!userInfo._id && !userInfo.id)) {
      console.warn('No user info found for download logging, using fallback');
      userInfo = {
        _id: '507f1f77bcf86cd799439011', // Valid ObjectId format
        username: 'Unknown User',
        name: 'Unknown User'
      };
    }

    // Ensure user ID is a valid ObjectId format (24 character hex string)
    let userId = userInfo._id || userInfo.id || '507f1f77bcf86cd799439011';
    
    // If it's a number, convert to ObjectId format
    if (typeof userId === 'number') {
      // Convert number to a valid ObjectId format
      userId = '507f1f77bcf86cd799439011';
    }
    
    // If it's not a valid ObjectId format, use fallback
    if (typeof userId !== 'string' || userId.length !== 24) {
      userId = '507f1f77bcf86cd799439011';
    }

    const logData = {
      user: userId,
      username: userInfo.username || userInfo.name || 'Unknown User',
      reportName: reportName,
      module: module,
      reportType: additionalData.reportType || 'EXCEL',
      fileSize: 0,
      downloadUrl: window.location.pathname,
      filters: additionalData.filters || {},
      ipAddress: additionalData.ipAddress || '',
      userAgent: navigator.userAgent,
      status: 'FAILED',
    };


    apiService.createDownloadLog(logData).catch((logError) => {
      console.error('Failed to log failed download:', logError);
    });
  } catch (logError) {
    console.error('Failed download logging error:', logError);
  }
};

// Enhanced Excel download function with logging
export const downloadExcelWithLogging = async (data, fileName, module, reportName, reportType = 'EXCEL', additionalData = {}) => {
  try {
    
    const XLSX = await import('xlsx');
    
    // Validate data
    if (!data || !Array.isArray(data) || data.length === 0) {
      throw new Error('No data provided for Excel export');
    }
    
    
    // Create worksheet and workbook with proper options
    const worksheet = XLSX.utils.json_to_sheet(data, {
      header: Object.keys(data[0]), // Explicitly set headers
      skipHeader: false
    });
    
    // Set column widths for better readability
    const colWidths = [];
    if (data.length > 0) {
      Object.keys(data[0]).forEach((key, index) => {
        const maxLength = Math.max(
          key.length,
          ...data.map(row => String(row[key] || '').length)
        );
        colWidths[index] = Math.min(Math.max(maxLength + 2, 10), 50);
      });
    }
    worksheet['!cols'] = colWidths.map(width => ({ width }));
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, reportName || 'Sheet1');

    // Generate Excel buffer using array buffer for better compatibility
    const excelBuffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
      compression: true
    });

    // Convert to Blob with proper MIME type
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    
    
    // Validate blob size
    if (blob.size === 0) {
      throw new Error('Generated Excel file is empty');
    }
    
    // Trigger download
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);


    // Log the successful download
    await logDownload(module, reportName, reportType, blob.size, additionalData);
    
  } catch (error) {
    console.error('Excel download error:', error);
    
    // Try fallback method
    try {
      await downloadExcelFallback(data, fileName, module, reportName, reportType, additionalData);
    } catch (fallbackError) {
      console.error('Fallback method also failed:', fallbackError);
      await logFailedDownload(module, reportName, error, additionalData);
      throw error;
    }
  }
};

// Fallback Excel download method
const downloadExcelFallback = async (data, fileName, module, reportName, reportType = 'EXCEL', additionalData = {}) => {
  const XLSX = await import('xlsx');
  
  // Create worksheet with minimal options
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');

  // Use different write options
  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'buffer'
  });

  // Create blob with different MIME type
  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.ms-excel'
  });
  
  
  // Trigger download
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);

  // Log the successful download
  await logDownload(module, reportName, reportType, blob.size, additionalData);
  
};
