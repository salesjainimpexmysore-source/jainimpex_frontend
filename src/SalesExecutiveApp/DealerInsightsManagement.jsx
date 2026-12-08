import React, { useState, useEffect } from 'react';
import { Search, Eye, TrendingUp, AlertCircle, DollarSign, Package, Award , IndianRupee} from 'lucide-react';
import apiService from '../services/api';

const DealerInsightsManagement = () => {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  useEffect(() => {
    fetchDealers();
  }, []);

  const fetchDealers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getDealers({ status: 'active' });
      if (response.success) {
        const dealersData = response.dealers || [];
        
        // Fetch invoice count for each dealer
        const dealersWithOrders = await Promise.all(
          dealersData.map(async (dealer) => {
            try {
              // Fetch all invoices for this dealer to count them
              const invoicesRes = await apiService.axios.get(`/dealer-invoices?dealer=${dealer._id}`);
              console.log('Invoice response for', dealer.name, ':', invoicesRes);
              
              // Count invoices from the response
              let totalOrders = 0;
              if (invoicesRes.invoices && Array.isArray(invoicesRes.invoices)) {
                totalOrders = invoicesRes.invoices.length;
              } else if (invoicesRes.data?.invoices && Array.isArray(invoicesRes.data.invoices)) {
                totalOrders = invoicesRes.data.invoices.length;
              } else if (invoicesRes.pagination?.total) {
                totalOrders = invoicesRes.pagination.total;
              } else if (invoicesRes.data?.pagination?.total) {
                totalOrders = invoicesRes.data.pagination.total;
              }
              
              console.log('Total orders for', dealer.name, ':', totalOrders);
              return { ...dealer, totalOrders };
            } catch (error) {
              console.error(`Failed to fetch orders for dealer ${dealer._id}:`, error);
              return { ...dealer, totalOrders: 0 };
            }
          })
        );
        
        setDealers(dealersWithOrders);
      }
    } catch (error) {
      console.error('Failed to fetch dealers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDealerInsights = async (dealerId) => {
    try {
      setInsightsLoading(true);
      console.log('Fetching insights for dealer:', dealerId);
      
      const response = await apiService.axios.get(`/se/dealer-insights/${dealerId}`);
      console.log('Insights response:', response);
      
      if (response.success) {
        setInsights(response.insights);
      } else {
        console.error('Insights fetch failed:', response);
        setInsights(null);
      }
    } catch (error) {
      console.error('Failed to fetch insights:', error);
      setInsights(null);
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleViewDetails = (dealer) => {
    setSelectedDealer(dealer);
    setShowDetailsModal(true);
    fetchDealerInsights(dealer._id || dealer.id);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'safe': return 'bg-green-100 text-green-800';
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'critical': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount) => {
    return `₹${amount?.toLocaleString('en-IN') || 0}`;
  };

  const filteredDealers = dealers.filter(dealer =>
    dealer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dealer.code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dealer Insights Management</h1>
          <p className="text-gray-600 mt-1">View dealer financial health, purchase patterns, and recommendations</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search dealers by name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Dealers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600">Loading dealers...</p>
          </div>
        ) : filteredDealers.length > 0 ? (
          filteredDealers.map((dealer) => (
            <div
              key={dealer._id || dealer.id}
              className="bg-white rounded-lg shadow hover:shadow-md transition-shadow p-4 cursor-pointer"
              onClick={() => handleViewDetails(dealer)}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{dealer.name}</h3>
                  <p className="text-sm text-gray-500">{dealer.code}</p>
                </div>
                <Eye size={20} className="text-blue-600" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Credit Limit:</span>
                  <span className="font-medium">{formatCurrency(dealer.creditLimit)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Credit Days:</span>
                  <span className="font-medium">{dealer.creditDays} days</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Total Orders:</span>
                  <span className="font-medium">{dealer.totalOrders || 0}</span>
                </div>
              </div>

              <button className="mt-4 w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
                View Insights
              </button>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <p className="text-gray-500">No dealers found</p>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {showDetailsModal && selectedDealer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{selectedDealer.name}</h2>
                <p className="text-sm text-gray-600">{selectedDealer.code}</p>
              </div>
              <button
                onClick={() => {
                  setShowDetailsModal(false);
                  setInsights(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              {insightsLoading ? (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <p className="mt-2 text-gray-600">Loading insights...</p>
                </div>
              ) : insights ? (
                <div className="space-y-6">
                  {/* Outstanding Summary */}
                  <div className="bg-white border rounded-lg p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold flex items-center">
                        <IndianRupee size={20} className="mr-2 text-blue-600" />
                        Outstanding Summary
                      </h3>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(insights.outstanding.status)}`}>
                        {insights.outstanding.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Outstanding</p>
                        <p className="text-xl font-bold text-red-600">{formatCurrency(insights.outstanding.total)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Credit Limit</p>
                        <p className="text-xl font-bold">{formatCurrency(insights.outstanding.creditLimit)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Utilization</p>
                        <p className="text-xl font-bold text-orange-600">{insights.outstanding.utilizationPercent}%</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Days Left</p>
                        <p className={`text-xl font-bold ${insights.outstanding.creditDaysLeft < 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {insights.outstanding.creditDaysLeft}
                        </p>
                      </div>
                    </div>

                    {insights.outstanding.status === 'critical' && (
                      <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-sm text-red-800 flex items-center">
                          <AlertCircle size={16} className="mr-2" />
                          Critical: Collect payment before placing new order
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Ageing Analysis */}
                  <div className="bg-white border rounded-lg p-6">
                    <h3 className="text-lg font-semibold mb-4 flex items-center">
                      <TrendingUp size={20} className="mr-2 text-blue-600" />
                      Ageing Analysis
                    </h3>

                    <div className="space-y-3">
                      {Object.entries(insights.ageing).map(([bucket, amount]) => {
                        const total = Object.values(insights.ageing).reduce((sum, val) => sum + val, 0);
                        const percentage = total > 0 ? (amount / total) * 100 : 0;
                        
                        let color = 'bg-green-500';
                        if (bucket === '31-60') color = 'bg-yellow-500';
                        if (bucket === '61-90') color = 'bg-orange-500';
                        if (bucket === '90+') color = 'bg-red-500';

                        return (
                          <div key={bucket}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-gray-600">{bucket} days</span>
                              <span className="font-medium">{formatCurrency(amount)}</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`${color} h-2 rounded-full transition-all`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Last Purchase & Trends */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Last Purchase */}
                    <div className="bg-white border rounded-lg p-6">
                      <h3 className="text-lg font-semibold mb-4 flex items-center">
                        <Package size={20} className="mr-2 text-blue-600" />
                        Last Purchase
                      </h3>

                      {insights.lastPurchase.date ? (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Date:</span>
                            <span className="font-medium">{new Date(insights.lastPurchase.date).toLocaleDateString()}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Invoice:</span>
                            <span className="font-medium">{insights.lastPurchase.invoiceNumber}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Amount:</span>
                            <span className="font-bold text-blue-600">{formatCurrency(insights.lastPurchase.totalValue)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Days Ago:</span>
                            <span className="font-medium">{insights.lastPurchase.daysSinceLastPurchase} days</span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm">No purchase history</p>
                      )}
                    </div>

                    {/* Purchase Trends */}
                    <div className="bg-white border rounded-lg p-6">
                      <h3 className="text-lg font-semibold mb-4">Purchase Trends</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Last 30 Days:</span>
                          <span className="font-medium">{formatCurrency(insights.purchaseHistory.last30Days)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Last 60 Days:</span>
                          <span className="font-medium">{formatCurrency(insights.purchaseHistory.last60Days)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Last 90 Days:</span>
                          <span className="font-medium">{formatCurrency(insights.purchaseHistory.last90Days)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Avg Order:</span>
                          <span className="font-bold text-blue-600">{formatCurrency(insights.purchaseHistory.averageOrderValue)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Scheme Points */}
                  <div className="bg-white border rounded-lg p-6">
                    <h3 className="text-lg font-semibold mb-4 flex items-center">
                      <Award size={20} className="mr-2 text-blue-600" />
                      Scheme Points
                    </h3>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center">
                        <p className="text-sm text-gray-600">Earned</p>
                        <p className="text-2xl font-bold text-green-600">{insights.schemePoints.totalEarned}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-gray-600">Redeemed</p>
                        <p className="text-2xl font-bold text-red-600">{insights.schemePoints.totalRedeemed}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-gray-600">Available</p>
                        <p className="text-2xl font-bold text-blue-600">{insights.schemePoints.availablePoints}</p>
                      </div>
                    </div>
                  </div>

                  {/* Product Recommendations */}
                  <div className="bg-white border rounded-lg p-6">
                    <h3 className="text-lg font-semibold mb-4">Product Recommendations</h3>

                    {insights.recommendations.length > 0 ? (
                      <div className="space-y-3">
                        {insights.recommendations.map((rec, index) => (
                          <div key={index} className="border rounded-lg p-3 hover:bg-gray-50">
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">{rec.productName}</p>
                                <p className="text-sm text-gray-500">{rec.productCode}</p>
                                <p className="text-sm text-blue-600 mt-1">💡 {rec.reason}</p>
                                <p className="text-sm text-green-600">→ {rec.suggestedAction}</p>
                              </div>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${rec.priority === 1 ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                P{rec.priority}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm">No recommendations available</p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-center text-gray-500 py-12">No insights available</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DealerInsightsManagement;
