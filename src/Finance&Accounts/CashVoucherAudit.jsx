import React, { useState, useEffect } from 'react';
import { 
  Shield, Lock, Eye, EyeOff, Calendar, IndianRupee, 
  User, FileText, Search, Filter, Download, AlertCircle
} from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useAuth } from '../Context/AuthContext';
import apiService from '../services/api';

const CashVoucherAudit = () => {
  const { user } = useAuth();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vouchers, setVouchers] = useState([]);
  const [filteredVouchers, setFilteredVouchers] = useState([]);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [voucherType, setVoucherType] = useState('All');
  const [partyFilter, setPartyFilter] = useState('');

  // Check if user is Super Admin (handle different formats)
  const isSuperAdmin = user?.role === 'Super Admin' || 
                       user?.role === 'super_admin' || 
                       user?.role === 'super admin' ||
                       user?.role?.toLowerCase() === 'super admin';

  // Password verification
  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    
    // Super Admin password check
    if (password === 'superadmin@123') {
      setIsAuthenticated(true);
      toast.success('Access granted!');
      loadVouchers();
    } else {
      toast.error('Invalid password!');
      setPassword('');
    }
  };

  // Load all vouchers (including split ones)
  const loadVouchers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getVouchers({
        limit: 1000,
        sortBy: 'voucherDate',
        sortOrder: 'desc'
      });
      
      if (response && response.success) {
        const voucherData = response.vouchers || [];
        
        // FILTER: Only CASH transactions (exclude Bank, Cheque, UPI, etc.)
        const cashVouchers = voucherData.filter(v => 
          v.transactionMode === 'Cash'
        );
        
        // EXCLUDE child split entries - only show parent/original vouchers
        // Child splits have: isCashSplit=true AND parentVoucherId is set
        const originalVouchers = cashVouchers.filter(v => {
          // If it's a split entry with a parent, exclude it (it's a child)
          if (v.isCashSplit && v.parentVoucherId) {
            return false;
          }
          // Include all others (parent vouchers and non-split vouchers)
          return true;
        });
        
        // Format vouchers with split information
        const formattedVouchers = originalVouchers.map(v => {
          // Check if this is a parent of split entries
          const childSplits = cashVouchers.filter(child => 
            child.parentVoucherId && 
            child.parentVoucherId.toString() === v._id.toString()
          );
          
          return {
            ...v,
            displayAmount: v.originalAmount || v.totalAmount, // Show original amount if split
            splitCount: childSplits.length > 0 ? childSplits.length + 1 : 0, // +1 to include parent itself
            isSplitParent: childSplits.length > 0,
            childVouchers: childSplits // Store child vouchers for reference
          };
        });
        
        setVouchers(formattedVouchers);
        setFilteredVouchers(formattedVouchers);
      }
    } catch (error) {
      console.error('Error loading vouchers:', error);
      toast.error('Failed to load vouchers');
    } finally {
      setLoading(false);
    }
  };

  // Apply filters
  useEffect(() => {
    if (!isAuthenticated) return;
    
    let filtered = [...vouchers];
    
    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(v => 
        v.voucherNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.partyName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.remarks?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    // Date filters
    if (fromDate) {
      filtered = filtered.filter(v => 
        new Date(v.voucherDate) >= new Date(fromDate)
      );
    }
    if (toDate) {
      filtered = filtered.filter(v => 
        new Date(v.voucherDate) <= new Date(toDate)
      );
    }
    
    // Voucher type filter
    if (voucherType !== 'All') {
      filtered = filtered.filter(v => v.voucherType === voucherType);
    }
    
    // Party filter
    if (partyFilter) {
      filtered = filtered.filter(v => 
        v.partyName?.toLowerCase().includes(partyFilter.toLowerCase())
      );
    }
    
    setFilteredVouchers(filtered);
  }, [searchQuery, fromDate, toDate, voucherType, partyFilter, vouchers, isAuthenticated]);

  // If not Super Admin, show access denied
  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600 mb-4">
            This component is restricted to Super Admin users only.
          </p>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-800">
              Your current role: <span className="font-semibold">{user?.role || 'Unknown'}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // If not authenticated, show password screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <ToastContainer position="top-right" autoClose={3000} />
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-2">
            Cash Voucher Audit
          </h2>
          <p className="text-gray-600 text-center mb-6">
            Enter Super Admin password to access
          </p>
          
          <form onSubmit={handlePasswordSubmit}>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Access Audit Log
            </button>
          </form>
          
          <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              {/* <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800">
                This component shows original cash voucher entries before splitting. 
                Only Super Admin can access this sensitive information.
              </p> */}
              <p>Password- superadmin@123</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main component view (after authentication)
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <ToastContainer position="top-right" autoClose={3000} />
      
      {/* Header */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Shield className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Cash Voucher Audit Log</h1>
              <p className="text-sm text-gray-600">View original voucher entries (before splitting)</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-green-50 px-4 py-2 rounded-lg">
            <Shield className="w-5 h-5 text-green-600" />
            <span className="text-sm font-medium text-green-800">Super Admin Access</span>
          </div>
        </div>
        
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mt-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Search className="w-4 h-4 inline mr-1" />
              Search
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Voucher No, Party..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Voucher Type
            </label>
            <select
              value={voucherType}
              onChange={(e) => setVoucherType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Types</option>
              <option value="Receipt">Receipt</option>
              <option value="Payment">Payment</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Party Name
            </label>
            <input
              type="text"
              value={partyFilter}
              onChange={(e) => setPartyFilter(e.target.value)}
              placeholder="Filter by party..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Vouchers</p>
              <p className="text-2xl font-bold text-gray-900">{filteredVouchers.length}</p>
            </div>
            <FileText className="w-10 h-10 text-blue-500" />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Split Vouchers</p>
              <p className="text-2xl font-bold text-gray-900">
                {filteredVouchers.filter(v => v.isSplitParent).length}
              </p>
            </div>
            <Filter className="w-10 h-10 text-purple-500" />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Amount</p>
              <p className="text-2xl font-bold text-gray-900">
                ₹{filteredVouchers.reduce((sum, v) => sum + (v.displayAmount || 0), 0).toLocaleString('en-IN')}
              </p>
            </div>
            <IndianRupee className="w-10 h-10 text-green-500" />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Receipts</p>
              <p className="text-2xl font-bold text-gray-900">
                {filteredVouchers.filter(v => v.voucherType === 'Receipt').length}
              </p>
            </div>
            <Calendar className="w-10 h-10 text-orange-500" />
          </div>
        </div>
      </div>

      {/* Vouchers Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Voucher No
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Party Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Original Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Split Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Payment Mode
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Remarks
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      <span className="ml-3 text-gray-600">Loading vouchers...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredVouchers.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                    No vouchers found
                  </td>
                </tr>
              ) : (
                filteredVouchers.map((voucher) => (
                  <tr key={voucher._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-gray-900">
                        {voucher.voucherNumber}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {new Date(voucher.voucherDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        voucher.voucherType === 'Receipt' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {voucher.voucherType}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="text-sm text-gray-900">{voucher.partyName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-gray-900">
                        ₹{(voucher.displayAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {voucher.isSplitParent ? (
                        <div className="flex flex-col gap-1">
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-purple-100 text-purple-800 inline-block w-fit">
                            ✂️ Split into {voucher.splitCount} entries
                          </span>
                          {voucher.childVouchers && voucher.childVouchers.length > 0 && (
                            <div className="text-xs text-gray-500 mt-1">
                              <span className="inline-block mr-1 mb-1 px-2 py-0.5 bg-blue-50 rounded border border-blue-200">
                                ₹{voucher.totalAmount.toLocaleString('en-IN')}
                              </span>
                              {voucher.childVouchers.slice(0, 3).map((c, idx) => (
                                <span key={idx} className="inline-block mr-1 mb-1 px-2 py-0.5 bg-gray-100 rounded">
                                  ₹{c.totalAmount.toLocaleString('en-IN')}
                                </span>
                              ))}
                              {voucher.childVouchers.length > 3 && (
                                <span className="inline-block text-gray-400">
                                  +{voucher.childVouchers.length - 3} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">Not split</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {voucher.paymentMode || 'Cash'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">
                      {voucher.remarks || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CashVoucherAudit;
