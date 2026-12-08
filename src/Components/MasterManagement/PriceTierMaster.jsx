import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit, Trash2, Eye, Filter, Download, BarChart3, TrendingUp, Users, DollarSign,IndianRupee } from 'lucide-react';

// Mock data
const mockCategories = [
  { id: '1', name: 'Sanitary Ware', code: 'SW' },
  { id: '2', name: 'Plumbing', code: 'PL' },
  { id: '3', name: 'Fittings', code: 'FT' },
];

const mockDealerTypes = [
  { id: '1', name: 'Retailer', code: 'RTL' },
  { id: '2', name: 'Wholesaler', code: 'WHL' },
  { id: '3', name: 'Contractor', code: 'CNT' },
];

const mockPriceTiers = [
  { id: '1', categoryId: '1', dealerTypeId: '1', basePrice: 1200, discountPercentage: 5, effectivePrice: 1140, isActive: true },
  { id: '2', categoryId: '1', dealerTypeId: '2', basePrice: 1200, discountPercentage: 10, effectivePrice: 1080, isActive: true },
  { id: '3', categoryId: '2', dealerTypeId: '1', basePrice: 850, discountPercentage: 8, effectivePrice: 782, isActive: true },
  { id: '4', categoryId: '2', dealerTypeId: '3', basePrice: 850, discountPercentage: 15, effectivePrice: 722.5, isActive: false },
  { id: '5', categoryId: '3', dealerTypeId: '2', basePrice: 500, discountPercentage: 12, effectivePrice: 440, isActive: true },
];

const PriceTierDashboard = () => {
  const [priceTiers, setPriceTiers] = useState(mockPriceTiers);
  const [filteredTiers, setFilteredTiers] = useState(mockPriceTiers);
  const [showModal, setShowModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [currentTier, setCurrentTier] = useState(null);
  const [printData, setPrintData] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dealerTypeFilter, setDealerTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priceRange, setPriceRange] = useState({ min: '', max: '' });
  const [showFilters, setShowFilters] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    categoryId: '',
    dealerTypeId: '',
    basePrice: '',
    discountPercentage: '',
    isActive: true
  });

  const calculateEffectivePrice = (basePrice, discount) => {
    return basePrice - (basePrice * discount) / 100;
  };

  // Dashboard stats
  const dashboardStats = {
    totalTiers: priceTiers.length,
    activeTiers: priceTiers.filter(t => t.isActive).length,
    inactiveTiers: priceTiers.filter(t => !t.isActive).length,
    avgDiscount: (priceTiers.reduce((acc, t) => acc + t.discountPercentage, 0) / priceTiers.length).toFixed(1),
    totalValue: priceTiers.reduce((acc, t) => acc + t.effectivePrice, 0)
  };

  // Filter and search logic
  useEffect(() => {
    let filtered = priceTiers;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(tier => {
        const category = mockCategories.find(c => c.id === tier.categoryId)?.name || '';
        const dealerType = mockDealerTypes.find(d => d.id === tier.dealerTypeId)?.name || '';
        return (
          category.toLowerCase().includes(searchTerm.toLowerCase()) ||
          dealerType.toLowerCase().includes(searchTerm.toLowerCase()) ||
          tier.basePrice.toString().includes(searchTerm) ||
          tier.effectivePrice.toString().includes(searchTerm)
        );
      });
    }

    // Category filter
    if (categoryFilter) {
      filtered = filtered.filter(tier => tier.categoryId === categoryFilter);
    }

    // Dealer type filter
    if (dealerTypeFilter) {
      filtered = filtered.filter(tier => tier.dealerTypeId === dealerTypeFilter);
    }

    // Status filter
    if (statusFilter !== '') {
      filtered = filtered.filter(tier => tier.isActive === (statusFilter === 'active'));
    }

    // Price range filter
    if (priceRange.min || priceRange.max) {
      filtered = filtered.filter(tier => {
        const price = tier.effectivePrice;
        return (!priceRange.min || price >= parseFloat(priceRange.min)) &&
          (!priceRange.max || price <= parseFloat(priceRange.max));
      });
    }

    setFilteredTiers(filtered);
  }, [searchTerm, categoryFilter, dealerTypeFilter, statusFilter, priceRange, priceTiers]);

  const handleAddTier = () => {
    setCurrentTier(null);
    setFormData({
      categoryId: '',
      dealerTypeId: '',
      basePrice: '',
      discountPercentage: '',
      isActive: true
    });
    setShowModal(true);
  };

  const handleEditTier = (tier) => {
    setCurrentTier(tier);
    setFormData({
      categoryId: tier.categoryId,
      dealerTypeId: tier.dealerTypeId,
      basePrice: tier.basePrice,
      discountPercentage: tier.discountPercentage,
      isActive: tier.isActive
    });
    setShowModal(true);
  };

  const handleDeleteTier = (tierId) => {
    if (window.confirm('Are you sure you want to delete this price tier?')) {
      setPriceTiers(priceTiers.filter(tier => tier.id !== tierId));
    }
  };

  const handleViewTier = (tier) => {
    setPrintData(tier);
    setShowPrintModal(true);
  };

  const handleSubmit = () => {
    if (!formData.categoryId || !formData.dealerTypeId || !formData.basePrice || !formData.discountPercentage) {
      alert('Please fill all required fields');
      return;
    }

    const effectivePrice = calculateEffectivePrice(
      parseFloat(formData.basePrice),
      parseFloat(formData.discountPercentage)
    );

    if (currentTier) {
      // Update existing tier
      setPriceTiers(priceTiers.map(tier =>
        tier.id === currentTier.id
          ? { ...tier, ...formData, basePrice: parseFloat(formData.basePrice), discountPercentage: parseFloat(formData.discountPercentage), effectivePrice }
          : tier
      ));
    } else {
      // Add new tier
      const newTier = {
        id: Date.now().toString(),
        ...formData,
        basePrice: parseFloat(formData.basePrice),
        discountPercentage: parseFloat(formData.discountPercentage),
        effectivePrice,
      };
      setPriceTiers([...priceTiers, newTier]);
    }

    setShowModal(false);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('printContent');
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Price Tier Details</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .details { margin: 20px 0; }
            .detail-row { margin: 10px 0; display: flex; justify-content: space-between; }
            .label { font-weight: bold; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter('');
    setDealerTypeFilter('');
    setStatusFilter('');
    setPriceRange({ min: '', max: '' });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-gray-900">Price Tier Management</h1>
            <button
              onClick={handleAddTier}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Plus size={20} />
              Add Price Tier
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Tiers</p>
                <p className="text-3xl font-bold text-gray-900">{dashboardStats.totalTiers}</p>
              </div>
              <div className="bg-[#EF7F1B]/10 p-3 rounded-full">
                <BarChart3 className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Tiers</p>
                <p className="text-3xl font-bold text-green-600">{dashboardStats.activeTiers}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <TrendingUp className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Discount</p>
                <p className="text-3xl font-bold text-orange-600">{dashboardStats.avgDiscount}%</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-full">
                <Users className="text-orange-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Value</p>
                <p className="text-3xl font-bold text-purple-600">₹{dashboardStats.totalValue.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
                <IndianRupee className="text-purple-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Inactive Tiers</p>
                <p className="text-3xl font-bold text-red-600">{dashboardStats.inactiveTiers}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-full">
                <TrendingUp className="text-red-600" size={24} />
              </div>
            </div>
          </div>

        </div>

        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <div className="flex flex-col lg:flex-row gap-4 mb-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Search by category, dealer type, or price..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Filter size={20} />
              Filters
            </button>
            <button
              onClick={clearFilters}
              className="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-lg transition-colors"
            >
              Clear All
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-4 border-t border-gray-200">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Categories</option>
                {mockCategories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>

              <select
                value={dealerTypeFilter}
                onChange={(e) => setDealerTypeFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Dealer Types</option>
                {mockDealerTypes.map(type => (
                  <option key={type.id} value={type.id}>{type.name}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <input
                type="number"
                placeholder="Min Price"
                value={priceRange.min}
                onChange={(e) => setPriceRange({ ...priceRange, min: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
              />

              <input
                type="number"
                placeholder="Max Price"
                value={priceRange.max}
                onChange={(e) => setPriceRange({ ...priceRange, max: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Category</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Dealer Type</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Base Price</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Discount</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Effective Price</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTiers.map((tier) => (
                  <tr key={tier.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {mockCategories.find(c => c.id === tier.categoryId)?.name || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {mockDealerTypes.find(d => d.id === tier.dealerTypeId)?.name || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 font-medium">
                      ₹{tier.basePrice.toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-4 text-sm text-orange-600 font-medium">
                      {tier.discountPercentage}%
                    </td>
                    <td className="px-6 py-4 text-sm text-green-600 font-bold">
                      ₹{tier.effectivePrice.toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${tier.isActive
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                        }`}>
                        {tier.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleViewTier(tier)}
                          className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                          title="View & Print"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => handleEditTier(tier)}
                          className="text-green-600 hover:text-green-800 p-1 rounded transition-colors"
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteTier(tier.id)}
                          className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredTiers.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <p>No price tiers found matching your criteria.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">
                {currentTier ? 'Edit Price Tier' : 'Add New Price Tier'}
              </h2>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Category</option>
                    {mockCategories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name} ({cat.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Dealer Type</label>
                  <select
                    value={formData.dealerTypeId}
                    onChange={(e) => setFormData({ ...formData, dealerTypeId: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Dealer Type</option>
                    {mockDealerTypes.map(type => (
                      <option key={type.id} value={type.id}>{type.name} ({type.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Base Price (₹)</label>
                  <input
                    type="number"
                    value={formData.basePrice}
                    onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })}
                    min="0"
                    step="0.01"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Discount Percentage (%)</label>
                  <input
                    type="number"
                    value={formData.discountPercentage}
                    onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                    min="0"
                    max="100"
                    step="0.01"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={true}>Active</option>
                    <option value={false}>Inactive</option>
                  </select>
                </div>

                {formData.basePrice && formData.discountPercentage && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Effective Price (₹)</label>
                    <div className="w-full border border-gray-200 rounded-lg px-3 py-2 bg-gray-50 text-green-600 font-bold">
                      ₹{calculateEffectivePrice(parseFloat(formData.basePrice) || 0, parseFloat(formData.discountPercentage) || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleSubmit}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  {currentTier ? 'Update Price Tier' : 'Add Price Tier'}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print Modal */}
      {showPrintModal && printData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Price Tier Details</h2>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <Download size={16} />
                  Print
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
                >
                  Close
                </button>
              </div>
            </div>

            <div id="printContent" className="p-6">
              <div className="header">
                <h1 className="text-3xl font-bold text-center mb-2">Price Tier Report</h1>
                <p className="text-gray-600 text-center">Generated on {new Date().toLocaleDateString()}</p>
              </div>

              <div className="details">
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Category:</span>
                  <span>{mockCategories.find(c => c.id === printData.categoryId)?.name || 'N/A'}</span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Dealer Type:</span>
                  <span>{mockDealerTypes.find(d => d.id === printData.dealerTypeId)?.name || 'N/A'}</span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Base Price:</span>
                  <span>₹{printData.basePrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Discount Percentage:</span>
                  <span>{printData.discountPercentage}%</span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Effective Price:</span>
                  <span className="font-bold text-green-600">₹{printData.effectivePrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Status:</span>
                  <span className={printData.isActive ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                    {printData.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="detail-row flex justify-between py-2 border-b border-gray-200">
                  <span className="font-bold">Savings Amount:</span>
                  <span className="text-orange-600 font-medium">₹{(printData.basePrice - printData.effectivePrice).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PriceTierDashboard;