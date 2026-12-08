import React, { useState, useEffect } from "react";
import {
  Package,
  MapPin,
  Filter,
  RefreshCw,
  AlertCircle,
  Warehouse,
  HardDrive,
  Box,
  Clock,
} from "lucide-react";
import { matchesProductSearch } from "../../utils/productSearch.js";

const RealTimeStockReport = () => {
  // State for stock data and loading status
  const [stockData, setStockData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");

  // More realistic filters for warehouse management
  const [filters, setFilters] = useState({
    warehouse: "",
    zone: "",
    product: "",
    showOnlyBlocked: false,
    criticalThreshold: 10, // Default to showing items with less than 10% available
  });

  // Fetch data from API (mock implementation)
  useEffect(() => {
    const fetchStockData = async () => {
      setLoading(true);

      try {
        // Simulate API call delay
        await new Promise((resolve) => setTimeout(resolve, 800));

        // More realistic mock data with actual warehouse scenarios
        const mockData = [
          {
            id: "WH001-A1-1001",
            productId: "1001",
            productName: "Premium Widget X200",
            sku: "PW-X200-BL",
            warehouse: "WH001",
            warehouseName: "Main Distribution Center",
            zone: "A1",
            zoneType: "High Value Storage",
            totalQuantity: 150,
            available: 120,
            blocked: 30,
            blockReasons: [
              { reason: "Quality Hold", quantity: 15 },
              { reason: "Customer Hold", quantity: 10 },
              { reason: "Cycle Count", quantity: 5 },
            ],
            lastMovement: "2023-06-20T14:30:00Z",
            nextAudit: "2023-07-15",
          },
          {
            id: "WH001-B2-1002",
            productId: "1002",
            productName: "Industrial Gizmo Pro",
            sku: "IG-PRO-45",
            warehouse: "WH001",
            warehouseName: "Main Distribution Center",
            zone: "B2",
            zoneType: "Bulk Storage",
            totalQuantity: 450,
            available: 420,
            blocked: 30,
            blockReasons: [{ reason: "Vendor Recall", quantity: 30 }],
            lastMovement: "2023-06-20T09:15:00Z",
            nextAudit: "2023-07-10",
          },
          {
            id: "WH002-C3-2005",
            productId: "2005",
            productName: "Deluxe Component Kit",
            sku: "DC-KIT-88",
            warehouse: "WH002",
            warehouseName: "North Regional Hub",
            zone: "C3",
            zoneType: "Assembly Zone",
            totalQuantity: 88,
            available: 50,
            blocked: 38,
            blockReasons: [
              { reason: "Engineering Review", quantity: 25 },
              { reason: "Safety Check", quantity: 13 },
            ],
            lastMovement: "2023-06-19T16:45:00Z",
            nextAudit: "2023-07-05",
          },
          {
            id: "WH003-D4-3001",
            productId: "3001",
            productName: "Basic Connector Pack",
            sku: "BC-PACK-10",
            warehouse: "WH003",
            warehouseName: "South Logistics Center",
            zone: "D4",
            zoneType: "Fast Moving",
            totalQuantity: 210,
            available: 210,
            blocked: 0,
            blockReasons: [],
            lastMovement: "2023-06-20T11:20:00Z",
            nextAudit: "2023-07-20",
          },
        ];

        setStockData(mockData);
        setLastUpdated(new Date().toISOString());
      } catch (error) {
        console.error("Failed to fetch stock data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStockData();

    // Set up polling for real-time updates (every 30 seconds)
    const intervalId = setInterval(fetchStockData, 30000);

    return () => clearInterval(intervalId);
  }, []);

  // Filter data based on user selections
  const filteredData = stockData.filter((item) => {
    // Apply warehouse filter
    if (filters.warehouse && item.warehouse !== filters.warehouse) {
      return false;
    }

    // Apply zone filter
    if (filters.zone && item.zone !== filters.zone) {
      return false;
    }

    // Apply product filter
    if (filters.product && !matchesProductSearch(item, filters.product)) {
      return false;
    }

    // Show only blocked items filter
    if (filters.showOnlyBlocked && item.blocked === 0) {
      return false;
    }

    // Show critical stock items (less than threshold% available)
    if (filters.criticalThreshold > 0) {
      const availablePercent = (item.available / item.totalQuantity) * 100;
      if (availablePercent >= filters.criticalThreshold) {
        return false;
      }
    }

    return true;
  });

  // Get unique warehouses and zones for filter dropdowns
  const warehouses = [...new Set(stockData.map((item) => item.warehouse))];
  const zones = [...new Set(stockData.map((item) => item.zone))];

  // Calculate summary metrics
  const totalItems = stockData.length;
  const totalBlocked = stockData.reduce((sum, item) => sum + item.blocked, 0);
  const totalAvailable = stockData.reduce(
    (sum, item) => sum + item.available,
    0
  );
  const criticalItems = stockData.filter((item) => {
    const availablePercent = (item.available / item.totalQuantity) * 100;
    return availablePercent < 10;
  }).length;

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
      {/* Header with key metrics */}
      <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Package className="text-blue-600 mr-3" size={24} />
            <div>
              <h1 className="text-xl font-bold text-gray-800">
                Real-Time Stock Report
              </h1>
              <p className="text-sm text-gray-600">
                Location & Blocked Stock Details • Last updated:{" "}
                {new Date(lastUpdated).toLocaleString()}
              </p>
            </div>
          </div>
          <button
            onClick={() => window.location.reload()}
            className={`p-2 rounded-full ${
              loading ? "animate-spin" : ""
            } hover:bg-gray-100`}
            disabled={loading}
          >
            <RefreshCw size={20} className="text-gray-600" />
          </button>
        </div>

        {/* Key metrics bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          <div className="bg-white p-3 rounded border border-gray-200 shadow-xs">
            <div className="flex items-center">
              <Warehouse size={18} className="text-blue-500 mr-2" />
              <span className="text-sm text-gray-600">Total Locations</span>
            </div>
            <div className="text-2xl font-bold mt-1">{stockData.length}</div>
          </div>

          <div className="bg-white p-3 rounded border border-gray-200 shadow-xs">
            <div className="flex items-center">
              <Box size={18} className="text-green-500 mr-2" />
              <span className="text-sm text-gray-600">Available Stock</span>
            </div>
            <div className="text-2xl font-bold mt-1">{totalAvailable}</div>
          </div>

          <div className="bg-white p-3 rounded border border-gray-200 shadow-xs">
            <div className="flex items-center">
              <AlertCircle size={18} className="text-yellow-500 mr-2" />
              <span className="text-sm text-gray-600">Blocked Stock</span>
            </div>
            <div className="text-2xl font-bold mt-1">{totalBlocked}</div>
          </div>

          <div className="bg-white p-3 rounded border border-gray-200 shadow-xs">
            <div className="flex items-center">
              <HardDrive size={18} className="text-red-500 mr-2" />
              <span className="text-sm text-gray-600">Critical Items</span>
            </div>
            <div className="text-2xl font-bold mt-1">{criticalItems}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Warehouse filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Warehouse
            </label>
            <select
              value={filters.warehouse}
              onChange={(e) =>
                setFilters({ ...filters, warehouse: e.target.value })
              }
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((wh) => (
                <option key={wh} value={wh}>
                  {wh}
                </option>
              ))}
            </select>
          </div>

          {/* Zone filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Zone
            </label>
            <select
              value={filters.zone}
              onChange={(e) => setFilters({ ...filters, zone: e.target.value })}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Zones</option>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>

          {/* Product search */}
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search Products
            </label>
            <div className="relative">
              <Package
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Search by product name or SKU"
                value={filters.product}
                onChange={(e) =>
                  setFilters({ ...filters, product: e.target.value })
                }
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Quick filters */}
          <div className="flex items-end space-x-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="showOnlyBlocked"
                checked={filters.showOnlyBlocked}
                onChange={(e) =>
                  setFilters({ ...filters, showOnlyBlocked: e.target.checked })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label
                htmlFor="showOnlyBlocked"
                className="ml-2 block text-sm text-gray-700"
              >
                Blocked Only
              </label>
            </div>
          </div>
        </div>

        {/* Advanced filters */}
        <div className="mt-4 flex items-center space-x-4">
          <div className="flex items-center">
            <label
              htmlFor="criticalThreshold"
              className="block text-sm text-gray-700 mr-2"
            >
              Show critical stock below:
            </label>
            <div className="relative">
              <input
                type="number"
                id="criticalThreshold"
                min="0"
                max="100"
                value={filters.criticalThreshold}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    criticalThreshold: parseInt(e.target.value) || 0,
                  })
                }
                className="w-16 p-1 border border-gray-300 rounded-md text-center"
              />
              <span className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500">
                %
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex justify-center items-center p-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Filter className="mx-auto mb-2" size={24} />
            <p>No stock items match your filters</p>
            <button
              onClick={() =>
                setFilters({
                  warehouse: "",
                  zone: "",
                  product: "",
                  showOnlyBlocked: false,
                  criticalThreshold: 10,
                })
              }
              className="mt-2 text-sm text-blue-600 hover:text-blue-800"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Product Details
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Location
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Stock Levels
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Blocked Details
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Last Activity
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredData.map((item) => {
                const availablePercent = Math.round(
                  (item.available / item.totalQuantity) * 100
                );

                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    {/* Product Details */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">
                        {item.productName}
                      </div>
                      <div className="text-sm text-gray-500">
                        SKU: {item.sku}
                      </div>
                      <div className="mt-2 flex items-center text-sm">
                        <Box className="text-gray-400 mr-1" size={14} />
                        <span>Total: {item.totalQuantity} units</span>
                      </div>
                    </td>

                    {/* Location Details */}
                    <td className="px-6 py-4">
                      <div className="font-medium">{item.warehouseName}</div>
                      <div className="text-sm text-gray-500">
                        <span className="font-semibold">
                          {item.warehouse}-{item.zone}
                        </span>{" "}
                        • {item.zoneType}
                      </div>
                    </td>

                    {/* Stock Levels */}
                    <td className="px-6 py-4">
                      <div className="mb-2">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-green-600 font-medium">
                            Available: {item.available}
                          </span>
                          <span>{availablePercent}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              availablePercent < 10
                                ? "bg-red-500"
                                : availablePercent < 30
                                ? "bg-yellow-500"
                                : "bg-green-500"
                            }`}
                            style={{ width: `${availablePercent}%` }}
                          ></div>
                        </div>
                      </div>
                      {item.blocked > 0 && (
                        <div className="text-sm">
                          <span className="text-yellow-600">
                            Blocked: {item.blocked}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Blocked Details */}
                    <td className="px-6 py-4">
                      {item.blocked > 0 ? (
                        <div className="space-y-2">
                          {item.blockReasons.map((reason, idx) => (
                            <div key={idx} className="text-sm">
                              <div className="flex items-center">
                                <AlertCircle
                                  className="text-yellow-500 mr-1"
                                  size={14}
                                />
                                <span className="font-medium">
                                  {reason.reason}:
                                </span>
                                <span className="ml-1">
                                  {reason.quantity} units
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">
                          No blocked stock
                        </span>
                      )}
                    </td>

                    {/* Last Activity */}
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-500">
                        <div className="flex items-center">
                          <Clock className="mr-1" size={14} />
                          <span>
                            Last movement:{" "}
                            {new Date(item.lastMovement).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="mt-1">Next audit: {item.nextAudit}</div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer */}
      {!loading && filteredData.length > 0 && (
        <div className="bg-gray-50 px-6 py-3 border-t border-gray-200 flex justify-between items-center">
          <div className="text-sm text-gray-500">
            Showing {filteredData.length} of {totalItems} locations
          </div>
          <div className="text-sm text-gray-500">
            <span className="font-medium">{totalBlocked}</span> total units
            blocked across all locations
          </div>
        </div>
      )}
    </div>
  );
};

export default RealTimeStockReport;
