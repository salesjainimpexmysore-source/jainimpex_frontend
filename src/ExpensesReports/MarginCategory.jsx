import React, { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, LineChart, Line, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, Package, Target, Filter, Calendar, Download, Eye, IndianRupee, BarChart3, Loader } from 'lucide-react';
import apiService from '../services/api';
import { downloadExcelWithLogging } from '../utils/downloadLogger.js';
import { currentFYStart, todayISO } from '../utils/reportConstants.js';

// The server currently returns `growth` as a placeholder 0 for every row. Treat it
// as unavailable rather than printing 0%, which would imply flat performance.
const hasGrowthData = (rows) => rows.some((r) => Number(r?.growth) > 0);

const MarginAnalysis = () => {
  const [selectedView, setSelectedView] = useState('category');
  const [selectedItem, setSelectedItem] = useState('all');
  const [fromDate, setFromDate] = useState(currentFYStart());
  const [toDate, setToDate] = useState(todayISO());
  const [dataSource, setDataSource] = useState('dealer');

  // Dynamic data state
  const [categoryData, setCategoryData] = useState([]);
  const [productData, setProductData] = useState([]);
  const [grossMarginData, setGrossMarginData] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    totalRevenue: 0,
    avgMargin: 0,
    totalUnits: 0,
    avgGrowth: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch category data
  const fetchCategoryData = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        dataSource,
        groupBy: selectedView === 'product' ? 'category' : selectedView,
        startDate: fromDate,
        endDate: toDate,
        search: '',
        page: 1,
        limit: 100 // Get all results
      };

      const response = await apiService.getMarginAnalysisByCategory(params);

      if (response.success) {
        setCategoryData(response.data);
        setSummaryStats(response.summary);
      } else {
        setError('Failed to fetch category data');
      }
    } catch (error) {
      console.error('Error fetching category data:', error);
      setError('Error fetching category data');
    } finally {
      setLoading(false);
    }
  };

  // Fetch product data
  const fetchProductData = async () => {
    try {
      const params = {
        dataSource,
        startDate: fromDate,
        endDate: toDate,
        search: '',
        page: 1,
        limit: 100
      };

      const response = await apiService.getMarginAnalysisByProduct(params);

      if (response.success) {
        setProductData(response.data);
      } else {
        setError('Failed to fetch product data');
      }
    } catch (error) {
      console.error('Error fetching product data:', error);
      setError('Error fetching product data');
    }
  };

  // Fetch gross margin trend data
  const fetchGrossMarginTrend = async () => {
    try {
      const params = {
        dataSource,
        startDate: fromDate,
        endDate: toDate
      };

      const response = await apiService.getGrossMarginTrend(params);

      if (response.success) {
        setGrossMarginData(response.data);
      } else {
        setError('Failed to fetch gross margin trend data');
      }
    } catch (error) {
      console.error('Error fetching gross margin trend:', error);
      setError('Error fetching gross margin trend data');
    }
  };

  // Fetch data when filters change
  useEffect(() => {
    fetchCategoryData();
    fetchProductData();
    fetchGrossMarginTrend();
  }, [dataSource, fromDate, toDate, selectedView]);

  // Values are used exactly as the server returns them. Nothing is derived,
  // estimated or pro-rated on the client, so what is displayed always matches
  // the API response.
  const fullData = selectedView === 'product' ? productData : categoryData;
  const itemKey = selectedView === 'product' ? 'product' : 'category';
  const sourceKey = dataSource === 'dealer' ? 'dealer' : 'supplier';

  // Gross margin trend, limited to the selected date range
  const filteredGrossMarginData = useMemo(() => {
    const from = fromDate ? new Date(fromDate) : new Date(0);
    const to = toDate ? new Date(toDate) : new Date();
    return grossMarginData.filter(d => new Date(d.date) >= from && new Date(d.date) <= to);
  }, [fromDate, toDate, grossMarginData]);

  // Filtered data based on selected item
  const filteredData = useMemo(() => {
    return selectedItem === 'all'
      ? fullData
      : fullData.filter(item => item[itemKey]?.toLowerCase() === selectedItem.toLowerCase());
  }, [fullData, selectedItem, itemKey]);

  const growthAvailable = useMemo(() => hasGrowthData(filteredData), [filteredData]);

  // Pie chart data
  const pieData = filteredData.map(item => ({
    name: item[itemKey],
    value: item.revenue,
  }));

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#F97316'];

  // Overall metrics — taken verbatim from the API summary, coerced so a missing
  // field can't produce NaN in the cards.
  const overallMetrics = useMemo(() => ({
    totalRevenue: Number(summaryStats?.totalRevenue) || 0,
    avgMargin: Number(summaryStats?.avgMargin) || 0,
    totalUnits: Number(summaryStats?.totalUnits) || 0,
    avgGrowth: Number(summaryStats?.avgGrowth) || 0
  }), [summaryStats]);

  const exportToExcel = async () => {
    if (fullData.length === 0) {
      alert('No data available to export');
      return;
    }

    try {
      // Exports exactly what is on screen, with raw numbers (no ₹K rounding)
      const exportData = filteredData.map((item) => ({
        [itemKey.charAt(0).toUpperCase() + itemKey.slice(1)]: item[itemKey],
        ...(selectedView === 'product' && { Category: item.category }),
        [sourceKey.charAt(0).toUpperCase() + sourceKey.slice(1)]: item[sourceKey],
        Revenue: Number(item.revenue) || 0,
        'Units Sold': Number(item.units) || 0,
        'Gross Margin %': Number(item.margin) || 0,
        Profit: Number(item.profit) || 0,
        'Growth Rate %': growthAvailable ? (Number(item.growth) || 0) : 'N/A',
      }));

      const fileName = `${dataSource}_${selectedView}_data_${todayISO()}.xlsx`;

      // Use the enhanced download function with logging
      await downloadExcelWithLogging(
        exportData,
        fileName,
        'Margin Category',
        'Margin Category Analysis',
        'EXCEL',
        {
          filters: {
            dataSource,
            selectedView,
            selectedItem,
            fromDate,
            toDate,
            recordsCount: exportData.length,
            totalRevenue: filteredData.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0),
            totalProfit: filteredData.reduce((sum, item) => sum + (Number(item.profit) || 0), 0),
            averageMargin: filteredData.length
              ? filteredData.reduce((sum, item) => sum + (Number(item.margin) || 0), 0) / filteredData.length
              : 0
          }
        }
      );

    } catch (error) {
      console.error('Error exporting Excel:', error);
      alert('Failed to export Excel file: ' + error.message);
    }
  };

  const resetFilters = () => {
    setSelectedView('category');
    setSelectedItem('all');
    setFromDate(currentFYStart());
    setToDate(todayISO());
    setDataSource('dealer');
  };


  return (
 <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 p-6">
          <div className="w-full">
            {/* Header */}
            <div className="mb-8">
              <div className="flex items-center space-x-3 mb-2">
                <div className="p-3 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl shadow-lg">
                  <BarChart3 className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                    Analytics Dashboard
                  </h1>
                  <p className="text-gray-600 mt-1">{dataSource.charAt(0).toUpperCase() + dataSource.slice(1)}-based margin analysis and insights</p>
                </div>
              </div>
            </div>
        {/* Filters in a Single Line */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 mb-6 flex flex-wrap gap-3 items-center">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {/* The period selector was removed: the API does not accept a period
              parameter, so it changed nothing. Add it back once the server supports it. */}
          <select
            value={dataSource}
            onChange={(e) => {
              setDataSource(e.target.value);
              setSelectedItem('all');
            }}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="dealer">Dealer</option>
            <option value="supplier">Supplier</option>
          </select>
          <select
            value={selectedView}
            onChange={(e) => {
              setSelectedView(e.target.value);
              setSelectedItem('all');
            }}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="brand">Brand View</option>
            <option value="category">Category View</option>
            <option value="subcategory">Subcategory View</option>
            <option value="product">Product View</option>
          </select>
          <select
            value={selectedItem}
            onChange={(e) => setSelectedItem(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All {selectedView.charAt(0).toUpperCase() + selectedView.slice(1)}s</option>
            {fullData.map(item => (
              <option key={item[itemKey]} value={item[itemKey]}>{item[itemKey]}</option>
            ))}
          </select>
          <button
            onClick={exportToExcel}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="h-4 w-4" />
            Export to Excel
          </button>
          <button
  onClick={resetFilters}
  className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
>
  Reset
</button>

        </div>

        {/* Key Metrics Cards. Every figure comes from the API summary — the
            hardcoded percentage badges that used to sit here have been removed. */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <IndianRupee className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <h3 className="text-slate-600 text-sm font-medium mb-1">Total Revenue</h3>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? <Loader className="w-6 h-6 animate-spin" /> : `₹${(overallMetrics.totalRevenue / 1000).toFixed(0)}K`}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <Target className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <h3 className="text-slate-600 text-sm font-medium mb-1">Avg Gross Margin</h3>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? <Loader className="w-6 h-6 animate-spin" /> : `${overallMetrics.avgMargin.toFixed(1)}%`}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Package className="h-6 w-6 text-purple-600" />
              </div>
            </div>
            <h3 className="text-slate-600 text-sm font-medium mb-1">Units Sold</h3>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? <Loader className="w-6 h-6 animate-spin" /> : `${(overallMetrics.totalUnits / 1000).toFixed(1)}K`}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-orange-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-orange-600" />
              </div>
            </div>
            <h3 className="text-slate-600 text-sm font-medium mb-1">Avg Growth Rate</h3>
            <p className="text-2xl font-bold text-slate-800">
              {loading
                ? <Loader className="w-6 h-6 animate-spin" />
                : (growthAvailable ? `${overallMetrics.avgGrowth.toFixed(1)}%` : '—')}
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Gross Margin Trend Chart */}
          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-800">Gross Margin Trend</h2>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Calendar className="h-4 w-4" />
                {fromDate} to {toDate}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader className="w-8 h-8 animate-spin text-blue-600" />
                  <span className="ml-2 text-gray-600">Loading trend data...</span>
                </div>
              ) : (
                <LineChart data={filteredGrossMarginData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" stroke="#64748B" />
                  <YAxis stroke="#64748B" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="margin" 
                    stroke="#3B82F6" 
                    strokeWidth={3}
                    dot={{ fill: '#3B82F6', strokeWidth: 2, r: 5 }}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Revenue by Category/Product Pie Chart */}
          <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-800">Revenue by {selectedView.charAt(0).toUpperCase() + selectedView.slice(1)}</h2>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Eye className="h-4 w-4" />
                Distribution
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader className="w-8 h-8 animate-spin text-blue-600" />
                  <span className="ml-2 text-gray-600">Loading pie chart...</span>
                </div>
              ) : (
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({name, percent}) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value) => [`₹${(value / 1000).toFixed(0)}K`, 'Revenue']}
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                    }}
                  />
                </PieChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category/Product Performance Chart */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-slate-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-800">{selectedView.charAt(0).toUpperCase() + selectedView.slice(1)} Performance Analysis</h2>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded"></div>
                <span className="text-sm text-slate-600">Revenue</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded"></div>
                <span className="text-sm text-slate-600">Margin %</span>
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={400}>
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader className="w-8 h-8 animate-spin text-blue-600" />
                <span className="ml-2 text-gray-600">Loading performance chart...</span>
              </div>
            ) : (
              <BarChart data={filteredData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey={itemKey} stroke="#64748B" />
                <YAxis yAxisId="left" stroke="#64748B" />
                <YAxis yAxisId="right" orientation="right" stroke="#64748B" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                  }}
                  formatter={(value, name) => {
                    if (name === 'revenue') return [`₹${(value / 1000).toFixed(0)}K`, 'Revenue'];
                    if (name === 'margin') return [`${value}%`, 'Margin'];
                    return [value, name];
                  }}
                />
                <Bar yAxisId="left" dataKey="revenue" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="margin" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
          </div>
        </div>

        {/* Detailed Table */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">{selectedView.charAt(0).toUpperCase() + selectedView.slice(1)} Details</h2>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Filter className="h-4 w-4" />
                {selectedItem === 'all' ? `All ${selectedView}s` : selectedItem}
              </div>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">{selectedView.charAt(0).toUpperCase() + selectedView.slice(1)}</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">{dataSource.charAt(0).toUpperCase() + dataSource.slice(1)}</th>
                  {selectedView === 'product' && <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Category</th>}
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Revenue</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Units Sold</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Gross Margin</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Profit</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Growth Rate</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Performance</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center">
                      <Loader className="w-6 h-6 animate-spin mx-auto" />
                      <p className="mt-2 text-gray-600">Loading data...</p>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-red-600">
                      {error}
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-gray-600">
                      No data found for the selected criteria
                    </td>
                  </tr>
                ) : (
                  filteredData.map((item, index) => (
                    <tr key={item[itemKey]} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className={`w-3 h-3 rounded-full mr-3`} style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                          <span className="text-sm font-medium text-slate-900">{item[itemKey]}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        {item[sourceKey]}
                      </td>
                      {selectedView === 'product' && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                          {item.category}
                        </td>
                      )}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 font-semibold">
                        ₹{(item.revenue / 1000).toFixed(0)}K
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        {item.units.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-1 bg-slate-200 rounded-full h-2 mr-3">
                            <div 
                              className="bg-green-500 h-2 rounded-full" 
                              style={{ width: `${Math.min(item.margin, 100)}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-medium text-slate-900">{item.margin}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 font-semibold">
                        ₹{(item.profit / 1000).toFixed(0)}K
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {growthAvailable ? (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            item.growth >= 0
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {item.growth >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {Math.abs(item.growth)}%
                          </span>
                        ) : (
                          <span className="text-sm text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {/* Classified on margin alone — growth is not supplied by the API,
                            so including it here would make "Excellent" unreachable. */}
                        <div className="flex items-center gap-2">
                          {item.margin > 40 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              Excellent
                            </span>
                          ) : item.margin > 35 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              Good
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              Needs Attention
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && !growthAvailable && filteredData.length > 0 && (
            <p className="px-6 py-3 text-xs text-slate-400 border-t border-slate-100">
              Growth rate is not calculated by the server yet, so it is shown as “—”.
            </p>
          )}
        </div>
      </div>
    // </div>
  );
};

export default MarginAnalysis;