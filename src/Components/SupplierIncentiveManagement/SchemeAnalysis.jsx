import { useState, useEffect } from 'react';
import { Search, Download, Calendar } from 'lucide-react';

const SchemeAnalysis = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });
  const [analysisData, setAnalysisData] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Mock data - replace with API calls
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch suppliers
        const mockSuppliers = [
          { id: 1, name: 'ABC Sanitary Ware Ltd', code: 'SUP001' },
          { id: 2, name: 'XYZ Plumbing Solutions', code: 'SUP002' },
          { id: 3, name: 'Premium Fittings Co', code: 'SUP003' },
          { id: 4, name: 'Elite Bath Systems', code: 'SUP004' }
        ];
        setSuppliers(mockSuppliers);

        // Auto-load data for first supplier
        if (mockSuppliers.length > 0 && !selectedSupplier) {
          setSelectedSupplier(mockSuppliers[0].id);
        }
      } catch (error) {
        showSnackbar('Failed to load suppliers', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (selectedSupplier) {
      fetchAnalysisData();
    }
  }, [selectedSupplier]);

  const fetchAnalysisData = async () => {
    try {
      setLoading(true);
      // Mock analysis data based on selected supplier
      const mockAnalysis = [
        {
          id: 1,
          schemeName: 'Q4 2024 Volume Growth Scheme',
          schemeType: 'Quantity',
          product: 'Premium Faucets',
          target: 1500,
          achieved: 1280,
          dueAmount: 12500,
          receivedAmount: 8750,
          pendingAmount: 3750,
          status: 'Partially Received'
        },
        {
          id: 2,
          schemeName: 'Q4 2024 Value Enhancement Scheme',
          schemeType: 'Value',
          product: 'Luxury Shower Sets',
          target: 750000,
          achieved: 680000,
          dueAmount: 47600,
          receivedAmount: 35000,
          pendingAmount: 12600,
          status: 'Partially Received'
        },
        {
          id: 3,
          schemeName: 'Annual Performance Bonus 2024',
          schemeType: 'Value',
          product: 'Toilet Seats & Accessories',
          target: 300000,
          achieved: 325000,
          dueAmount: 22750,
          receivedAmount: 22750,
          pendingAmount: 0,
          status: 'Fully Received'
        },
        {
          id: 4,
          schemeName: 'New Product Launch Incentive',
          schemeType: 'Quantity',
          product: 'Smart Bathroom Fittings',
          target: 500,
          achieved: 380,
          dueAmount: 19000,
          receivedAmount: 0,
          pendingAmount: 19000,
          status: 'Not Received'
        }
      ];
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 800));
      setAnalysisData(mockAnalysis);
      showSnackbar('Analysis data loaded successfully', 'success');
    } catch (error) {
      showSnackbar('Failed to load analysis data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchAnalysisData();
  };

  const handleExport = () => {
    // Export functionality would go here
    showSnackbar('Export to Excel initiated', 'info');
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Fully Received': return 'bg-green-100 text-green-800';
      case 'Partially Received': return 'bg-yellow-100 text-yellow-800';
      case 'Not Received': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const totalDue = analysisData.reduce((sum, item) => sum + item.dueAmount, 0);
  const totalReceived = analysisData.reduce((sum, item) => sum + item.receivedAmount, 0);
  const totalPending = analysisData.reduce((sum, item) => sum + item.pendingAmount, 0);
  const receivedPercentage = totalDue > 0 ? ((totalReceived / totalDue) * 100).toFixed(1) : 0;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Scheme Due vs Received Analysis</h1>
          <p className="text-gray-600">Track supplier scheme performance and payment status</p>
        </div>

        {/* Filters Section */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Supplier
              </label>
              <select
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Supplier</option>
                {suppliers.map(supplier => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name} ({supplier.code})
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                Start Date
              </label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                End Date
              </label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div className="flex items-end">
              <button
                onClick={handleSearch}
                disabled={loading || !selectedSupplier}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-md font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Search className="w-4 h-4" />
                {loading ? 'Loading...' : 'Search'}
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        {analysisData.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Schemes</p>
                  <p className="text-2xl font-bold text-gray-900">{analysisData.length}</p>
                </div>
                <div className="p-3 bg-[#EF7F1B]/10 rounded-full">
                  <Search className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Due Amount</p>
                  <p className="text-2xl font-bold text-gray-900">₹{totalDue.toLocaleString()}</p>
                </div>
                <div className="p-3 bg-purple-100 rounded-full">
                  <Download className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Received</p>
                  <p className="text-2xl font-bold text-green-600">₹{totalReceived.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">{receivedPercentage}% of due</p>
                </div>
                <div className="p-3 bg-green-100 rounded-full">
                  <Calendar className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Pending</p>
                  <p className="text-2xl font-bold text-red-600">₹{totalPending.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">{(100 - receivedPercentage).toFixed(1)}% pending</p>
                </div>
                <div className="p-3 bg-red-100 rounded-full">
                  <Search className="w-6 h-6 text-red-600" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Data Table */}
        {analysisData.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900">Scheme Analysis Details</h2>
              <button
                onClick={handleExport}
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                Export to Excel
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Scheme Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Target
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Achieved
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Due Amount
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Received
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Pending
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {analysisData.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{row.schemeName}</div>
                          <div className="text-sm text-gray-500">{row.schemeType} Scheme</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.product}</td>
                      <td className="px-6 py-4 text-sm text-gray-900 text-right">
                        {row.schemeType === 'Quantity' ? 
                          row.target.toLocaleString() : 
                          `₹${row.target.toLocaleString()}`
                        }
                      </td>
                      <td className="px-6 py-4 text-sm text-right">
                        <div className="text-gray-900">
                          {row.schemeType === 'Quantity' ? 
                            row.achieved.toLocaleString() : 
                            `₹${row.achieved.toLocaleString()}`
                          }
                        </div>
                        <div className="text-xs text-gray-500">
                          {((row.achieved / row.target) * 100).toFixed(1)}% achieved
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 text-right font-medium">
                        ₹{row.dueAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-green-600 text-right font-medium">
                        ₹{row.receivedAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-red-600 text-right font-medium">
                        ₹{row.pendingAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* No Data State */}
        {analysisData.length === 0 && !loading && selectedSupplier && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Analysis Data Found</h3>
            <p className="text-gray-500">No scheme data available for the selected supplier and date range.</p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-500">Loading analysis data...</p>
          </div>
        )}

        {/* Snackbar */}
        {snackbar.open && (
          <div className="fixed top-4 right-4 z-50">
            <div className={`px-4 py-3 rounded-md shadow-lg ${
              snackbar.severity === 'success' ? 'bg-green-600 text-white' :
              snackbar.severity === 'error' ? 'bg-red-600 text-white' :
              snackbar.severity === 'info' ? 'bg-blue-600 text-white' :
              'bg-yellow-600 text-white'
            }`}>
              <div className="flex items-center justify-between">
                <span>{snackbar.message}</span>
                <button
                  onClick={handleCloseSnackbar}
                  className="ml-4 text-white hover:text-gray-200"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SchemeAnalysis;