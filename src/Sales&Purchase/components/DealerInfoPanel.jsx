import React, { useState, useEffect, useRef } from 'react';
import { 
  CreditCard, ShoppingCart, AlertTriangle, CheckCircle, 
  XCircle, Calendar, DollarSign, RefreshCw , IndianRupee
} from 'lucide-react';
import apiService from '../../services/api';

const toFiniteNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatFiniteNumber = (value) => toFiniteNumber(value).toLocaleString('en-IN');

const DealerInfoPanel = ({ dealerId, onCreditStatusChange }) => {
  const [dealerInfo, setDealerInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestSequenceRef = useRef(0);

  useEffect(() => {
    if (dealerId) {
      loadDealerInfo(dealerId);
    } else {
      requestSequenceRef.current += 1;
      setDealerInfo(null);
      setError(null);
      setLoading(false);
    }

    return () => {
      requestSequenceRef.current += 1;
    };
  }, [dealerId]);

  const loadDealerInfo = async (requestedDealerId = dealerId) => {
    const normalizedDealerId = String(requestedDealerId || '');
    const requestSequence = ++requestSequenceRef.current;
    const isLatestRequest = () => requestSequenceRef.current === requestSequence;

    if (!normalizedDealerId || !isLatestRequest()) return;

    try {
      if (!isLatestRequest()) return;
      setDealerInfo(null);
      setLoading(true);
      if (!isLatestRequest()) return;
      setError(null);
      const response = await apiService.getDealerCompleteInfo(normalizedDealerId);

      if (!isLatestRequest()) return;
      if (response.success) {
        setDealerInfo(response);
        console.log('🏪 DealerInfoPanel - Full Response:', response);
        console.log('🏪 DealerInfoPanel - creditStatus:', response.creditStatus);
        console.log('🏪 DealerInfoPanel - paymentStatus:', response.paymentStatus);

        // Notify parent about credit status - pass complete response with creditStatus and dealerId
        if (onCreditStatusChange && isLatestRequest()) {
          const combinedStatus = {
            ...response.paymentStatus,
            creditStatus: response.creditStatus,
            extraDiscounts: response.extraDiscounts || [],
            dealerInfo: {
              dealerId: normalizedDealerId,
              dealerName: response.dealer?.name,
              dealerCode: response.dealer?.code
            }
          };
          console.log('🏪 DealerInfoPanel - Sending to parent:', combinedStatus);
          onCreditStatusChange(combinedStatus);
        }
      }
    } catch (error) {
      if (!isLatestRequest()) return;
      console.error('Error loading dealer info:', error);
      setError('Failed to load dealer information');
    } finally {
      if (isLatestRequest()) {
        setLoading(false);
      }
    }
  };

  if (!dealerId) return null;
  
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6 mb-6 border-2 border-blue-200">
        <div className="animate-pulse flex items-center justify-center py-8">
          <RefreshCw className="animate-spin mr-2" size={24} />
          <span>Loading dealer information...</span>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="bg-red-50 border-2 border-red-500 rounded-lg p-4 mb-6">
        <p className="text-red-600">{error}</p>
        <button 
          onClick={() => loadDealerInfo(dealerId)}
          className="mt-2 text-blue-600 hover:underline"
        >
          Try Again
        </button>
      </div>
    );
  }
  
  if (!dealerInfo) return null;

  const {
    dealer = {},
    creditStatus = {},
    lastPurchase,
    paymentStatus = {},
    extraDiscounts
  } = dealerInfo;
  const utilizationPercent = toFiniteNumber(creditStatus.utilizationPercent);
  const utilizationBarWidth = Math.min(Math.max(utilizationPercent, 0), 100);

  // Color coding for credit status
  const getStatusColor = (status) => {
    switch (status) {
      case 'good': return 'bg-green-100 border-green-500 text-green-800';
      case 'warning': return 'bg-yellow-100 border-yellow-500 text-yellow-800';
      case 'exceeded': return 'bg-red-100 border-red-500 text-red-800';
      default: return 'bg-gray-100 border-gray-500 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'good': return <CheckCircle className="text-green-600" size={20} />;
      case 'warning': return <AlertTriangle className="text-yellow-600" size={20} />;
      case 'exceeded': return <XCircle className="text-red-600" size={20} />;
      default: return null;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6 border-2 border-blue-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          📊 Dealer Information - {dealer.name} ({dealer.code})
        </h3>
        <button
          onClick={() => loadDealerInfo(dealerId)}
          className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Payment Overdue Alert - STRICT BLOCK */}
      {!paymentStatus.canCreateOrder && paymentStatus.status === 'overdue' && (
        <div className="bg-red-50 border-2 border-red-500 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-3">
            <XCircle className="text-red-600 flex-shrink-0 mt-1" size={24} />
            <div className="flex-1">
              <h4 className="font-bold text-red-900 text-lg mb-2">
                🚫 PAYMENT OVERDUE - Cannot Create Order
              </h4>
              <div className="space-y-1 text-red-800">
                <p>Outstanding Amount: ₹{formatFiniteNumber(paymentStatus.totalOutstanding)}</p>
                <p>Overdue Amount: ₹{formatFiniteNumber(paymentStatus.overdueAmount)}</p>
                <p>Credit Limit: ₹{formatFiniteNumber(creditStatus.creditLimit)}</p>
              </div>
              <p className="mt-3 font-semibold">{paymentStatus.blockReason}</p>
            </div>
          </div>
        </div>
      )}

      {/* Warning for Credit Limit Exceeded - ALLOW PENDING ORDERS */}
      {(creditStatus.status === 'exceeded' || creditStatus.status === 'warning') && paymentStatus.status !== 'overdue' && (
        <div className="bg-yellow-50 border-2 border-yellow-500 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="text-yellow-600 flex-shrink-0 mt-1" size={24} />
            <div className="flex-1">
              <h4 className="font-bold text-yellow-900 text-lg mb-2">
                {creditStatus.status === 'exceeded' 
                  ? '⚠️ CREDIT LIMIT EXCEEDED - Super Admin Credit Decision Required'
                  : '⚠️ WARNING: Approaching Credit Limit'}
              </h4>
              <div className="space-y-1 text-yellow-800 text-sm">
                <div className="flex justify-between">
                  <span>Invoice Outstanding:</span>
                  <span className="font-semibold">₹{formatFiniteNumber(creditStatus.invoiceOutstanding)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Confirmed Orders (not invoiced):</span>
                  <span className="font-semibold text-orange-700">₹{formatFiniteNumber(creditStatus.confirmedOrdersAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-yellow-300 pt-1 mt-1">
                  <span className="font-medium">Total Credit Used:</span>
                  <span className="font-bold">₹{formatFiniteNumber(creditStatus.totalCreditUsed)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Credit Limit:</span>
                  <span className="font-semibold">₹{formatFiniteNumber(creditStatus.creditLimit)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Available Credit:</span>
                  <span className="font-semibold">₹{formatFiniteNumber(creditStatus.availableCredit)}</span>
                </div>
              </div>
              <p className="mt-2 text-sm">
                {creditStatus.status === 'exceeded'
                  ? 'The order remains Pending for a Super Admin credit decision. Approval leaves it Pending until manual confirmation.'
                  : 'Please proceed with caution. Consider collecting payment first.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Info Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        {/* Credit Status Card */}
        <div className={`border-2 rounded-lg p-4 ${getStatusColor(creditStatus.status)}`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-semibold flex items-center gap-2">
              <CreditCard size={20} />
              Credit Status
            </h4>
            {getStatusIcon(creditStatus.status)}
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Limit:</span>
              <span className="font-bold">₹{formatFiniteNumber(creditStatus.creditLimit)}</span>
            </div>
            <div className="flex justify-between">
              <span>Invoice Outstanding:</span>
              <span className="font-bold">₹{formatFiniteNumber(creditStatus.invoiceOutstanding)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-orange-700">Confirmed Orders Not Invoiced:</span>
              <span className="font-bold text-orange-700">₹{formatFiniteNumber(creditStatus.confirmedOrdersAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-current border-opacity-20 pt-1">
              <span className="font-medium">Total Credit Used:</span>
              <span className="font-bold">₹{formatFiniteNumber(creditStatus.totalCreditUsed)}</span>
            </div>
            <div className="flex justify-between">
              <span>Available:</span>
              <span className="font-bold">₹{formatFiniteNumber(creditStatus.availableCredit)}</span>
            </div>
            <div className="flex justify-between">
              <span>As Of:</span>
              <span className="font-bold">
                {creditStatus.asOf ? new Date(creditStatus.asOf).toLocaleString('en-IN') : '—'}
              </span>
            </div>
            {/* Progress Bar */}
            <div className="mt-3">
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className={`h-3 rounded-full transition-all ${
                    utilizationPercent > 90 ? 'bg-red-600' :
                    utilizationPercent > 70 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                  style={{ width: `${utilizationBarWidth}%` }}
                />
              </div>
              <p className="text-center mt-1 font-bold">{formatFiniteNumber(creditStatus.utilizationPercent)}%</p>
            </div>
          </div>
        </div>

        {/* Last Purchase Card */}
        <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50">
          <h4 className="font-semibold flex items-center gap-2 mb-2">
            <ShoppingCart size={20} />
            Last Purchase
          </h4>
          {lastPurchase ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Date:</span>
                <span className="font-bold">{new Date(lastPurchase.orderDate).toLocaleDateString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span>Amount:</span>
                <span className="font-bold">₹{formatFiniteNumber(lastPurchase.orderAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Products:</span>
                <span className="font-bold">{lastPurchase.productCount} items</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="font-bold">{lastPurchase.status}</span>
              </div>
            </div>
          ) : (
            <p className="text-gray-600 text-sm">No previous purchases</p>
          )}
        </div>

        {/* Payment Status Card */}
        <div className="border-2 border-purple-200 rounded-lg p-4 bg-purple-50">
          <h4 className="font-semibold flex items-center gap-2 mb-2">
            <IndianRupee size={20} />
            Payment Status
          </h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Outstanding:</span>
              <span className="font-bold">₹{formatFiniteNumber(paymentStatus.totalOutstanding)}</span>
            </div>
            <div className="flex justify-between">
              <span>Overdue:</span>
              <span className="font-bold text-red-600">₹{formatFiniteNumber(paymentStatus.overdueAmount)}</span>
            </div>
            {paymentStatus.lastPaymentDate && (
              <>
                <div className="flex justify-between">
                  <span>Last Payment:</span>
                  <span className="font-bold">{new Date(paymentStatus.lastPaymentDate).toLocaleDateString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span>Amount:</span>
                  <span className="font-bold">₹{formatFiniteNumber(paymentStatus.lastPaymentAmount)}</span>
                </div>
              </>
            )}
            <div className="mt-2 flex items-center gap-2">
              {paymentStatus.status === 'good' && (
                <>
                  <CheckCircle size={16} className="text-green-600" />
                  <span className="text-green-700 font-semibold">Good Standing</span>
                </>
              )}
              {paymentStatus.status === 'warning' && (
                <>
                  <AlertTriangle size={16} className="text-yellow-600" />
                  <span className="text-yellow-700 font-semibold">Needs Attention</span>
                </>
              )}
              {paymentStatus.status === 'overdue' && (
                <>
                  <XCircle size={16} className="text-red-600" />
                  <span className="text-red-700 font-semibold">Overdue</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Extra Discounts */}
      {extraDiscounts && extraDiscounts.length > 0 && (
        <div className="border-2 border-orange-200 rounded-lg p-4 bg-orange-50 mb-4">
          <h4 className="font-semibold flex items-center gap-2 mb-3">
            🎁 Extra Discounts for This Dealer ({extraDiscounts.length})
          </h4>
          <div className="space-y-2">
            {extraDiscounts.slice(0, 5).map((discount, index) => {
              // Format target type for display
              const targetTypeDisplay = discount.targetType === 'product' ? 'Product' :
                                       discount.targetType === 'brand' ? 'Brand' :
                                       discount.targetType === 'subcategory' ? 'Subcategory' :
                                       discount.targetType === 'extendedSubcategory' ? 'Extended Level' :
                                       discount.targetType === 'category' ? 'Category' : 'All';
              
              return (
                <div key={index} className="flex items-start gap-2 text-sm bg-white p-2 rounded border border-orange-200">
                  <span className="text-orange-600 font-bold">•</span>
                  <div className="flex-1">
                    <div className="font-semibold text-gray-900">
                      {discount.discountPercentage}% Extra Discount
                    </div>
                    <div className="text-gray-700 mt-1">
                      <span className="font-medium text-orange-700">
                        {discount.discountPercentage}% off
                      </span>
                      <span className="ml-2 text-gray-600">
                        on <span className="font-semibold">{discount.targetName}</span> ({targetTypeDisplay})
                      </span>
                    </div>
                    {discount.description && (
                      <div className="text-xs text-gray-500 mt-1">
                        {discount.description}
                      </div>
                    )}
                    <div className="text-xs text-gray-500 mt-1">
                      Added on {new Date(discount.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                </div>
              );
            })}
            {extraDiscounts.length > 5 && (
              <p className="text-orange-700 text-sm font-medium text-center pt-2">
                + {extraDiscounts.length - 5} more extra discounts available
              </p>
            )}
          </div>
        </div>
      )}

      {/* No Extra Discounts Message */}
      {(!extraDiscounts || extraDiscounts.length === 0) && (
        <div className="border-2 border-gray-200 rounded-lg p-4 bg-gray-50 mb-4">
          <h4 className="font-semibold flex items-center gap-2 mb-2">
            🎁 Extra Discounts
          </h4>
          <p className="text-gray-600 text-sm">No extra discounts assigned to this dealer.</p>
        </div>
      )}

      {/* Credit Terms */}
      <div className="border-2 border-gray-200 rounded-lg p-4 bg-gray-50">
        <h4 className="font-semibold flex items-center gap-2 mb-2">
          <Calendar size={20} />
          Credit Terms
        </h4>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span>Regular Sales: <span className="font-bold text-blue-600">{dealer.creditDaysRegular || dealer.creditDays || 0} days</span></span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>CD Sales: <span className="font-bold text-green-600">{dealer.creditDaysCD || dealer.creditDays || 0} days</span></span>
          </div>
          <div className="text-xs text-gray-500 mt-2 italic">
            Due date will be calculated after order date
          </div>
        </div>
      </div>
    </div>
  );
};
export default DealerInfoPanel;
