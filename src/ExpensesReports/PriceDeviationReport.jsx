import React, { useState, useEffect, useRef } from "react";
import { 
  Calendar, Search, Download, 
  DollarSign, CreditCard, Clock, AlertTriangle, 
  TrendingDown, TrendingUp, FileText, ShoppingCart, 
  Users, Truck,
  IndianRupee, Loader2, ChevronDown, X
} from "lucide-react";
import apiService from "../services/api";
import { downloadExcelWithLogging } from "../utils/downloadLogger";

// Searchable Dropdown Component
function SearchableDropdown({ 
  options = [], 
  value, 
  onChange, 
  placeholder = "Select...", 
  label,
  displayKey = "name",
  valueKey = "_id"
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter options based on search query
  const filteredOptions = options.filter(option =>
    option[displayKey]?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get selected option display text
  const selectedOption = options.find(opt => opt[valueKey] === value);
  const displayText = selectedOption ? selectedOption[displayKey] : placeholder;

  const handleSelect = (optionValue) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setSearchQuery("");
  };

  return (
    <div ref={dropdownRef} className="relative">
      {label && <label className="block mb-2 text-sm font-medium text-gray-700">{label}</label>}
      
      {/* Dropdown Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-2 px-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-left flex items-center justify-between"
      >
        <span className={value ? "text-gray-900" : "text-gray-500"}>
          {displayText}
        </span>
        <div className="flex items-center gap-1">
          {value && (
            <X 
              size={16} 
              className="text-gray-400 hover:text-gray-600"
              onClick={handleClear}
            />
          )}
          <ChevronDown 
            size={20} 
            className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-hidden">
          {/* Search Input */}
          <div className="p-2 border-b border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full py-2 pl-9 pr-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>

          {/* Options List */}
          <div className="overflow-y-auto max-h-48">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <button
                  key={option[valueKey]}
                  type="button"
                  onClick={() => handleSelect(option[valueKey])}
                  className={`w-full text-left px-4 py-2 hover:bg-blue-50 transition-colors ${
                    value === option[valueKey] ? "bg-blue-100 text-blue-700" : "text-gray-900"
                  }`}
                >
                  {option[displayKey]}
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-gray-500 text-center">
                No results found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DeviationReport() {
  const [mainTab, setMainTab] = useState("sales"); // sales or purchase
  const [activeTab, setActiveTab] = useState("price");
  const [dateRange, setDateRange] = useState({
    fromDate: "",
    toDate: ""
  });
  const [searchTerm, setSearchTerm] = useState("");
  
  // Additional filters
  const [filters, setFilters] = useState({
    supplier: "",
    dealer: "",
    status: "",
    deviationRange: "all", // all, positive, negative, high
    product: ""
  });
  
  // Dropdown data
  const [suppliers, setSuppliers] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [products, setProducts] = useState([]);
  
  // Pagination state
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCount: 0,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false
  });
  
  // Data States
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch data from API
  const fetchData = async (page = pagination.currentPage) => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        type: mainTab,
        fromDate: dateRange.fromDate,
        toDate: dateRange.toDate,
        search: searchTerm,
        page: page,
        limit: pagination.limit,
        sortBy: 'date',
        sortOrder: 'desc',
        // Additional filters
        supplier: filters.supplier,
        dealer: filters.dealer,
        status: filters.status,
        deviationRange: filters.deviationRange,
        product: filters.product
      };


      let response;
      switch(activeTab) {
        case "price":
          response = await apiService.getPriceDeviationReport(params);
          break;
        case "quantity":
          response = await apiService.getQuantityDeviationReport(params);
          break;
        case "credit":
          response = await apiService.getCreditDeviationReport(params);
          break;
        case "payment":
          response = await apiService.getPaymentDeviationReport(params);
          break;
        case "discount":
          response = await apiService.getDiscountDeviationReport(params);
          break;
        case "dispatch":
          response = await apiService.getDispatchDeviations({
            fromDate: params.fromDate,
            toDate: params.toDate,
            search: params.search,
            dealer: params.dealer,
            page: params.page,
            limit: params.limit
          });
          break;
        default:
          response = { success: true, data: [], pagination: { currentPage: 1, totalPages: 1, totalCount: 0, limit: 10, hasNextPage: false, hasPrevPage: false } };
      }


      if (response.success) {
        setData(response.data || []);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      } else {
        console.error('❌ API returned error:', response.message);
        setError(response.message || 'Failed to fetch data');
      }
    } catch (error) {
      console.error('❌ Error fetching deviation data:', error);
      console.error('❌ Error details:', error.response?.data || error.message);
      setError(error.response?.data?.message || error.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  // Fetch data when dependencies change
  useEffect(() => {
    // Reset to first page when filters change
    setPagination(prev => ({ ...prev, currentPage: 1 }));
    fetchData(1);
  }, [mainTab, activeTab, dateRange.fromDate, dateRange.toDate, searchTerm, filters.supplier, filters.dealer, filters.status, filters.deviationRange, filters.product]);

  // Fetch suppliers and dealers on mount
  useEffect(() => {
    const fetchDropdownData = async () => {
      try {
        
        // Fetch suppliers
        const suppliersRes = await apiService.getSuppliers({ limit: 1000 });
        if (suppliersRes.success) {
          setSuppliers(suppliersRes.data || []);
        }

        // Fetch dealers
        const dealersRes = await apiService.getDealers({ limit: 1000 });
        if (dealersRes.success) {
          setDealers(dealersRes.data || []);
        }

        // Fetch products - backend returns 'products' not 'data'
        const productsRes = await apiService.getProducts({ limit: 1000 });
        if (productsRes.success) {
          // Backend returns { success: true, products: [...], pagination: {...} }
          const productData = productsRes.products || productsRes.data || [];
          setProducts(productData);
        } else {
          console.error('❌ Products API returned success: false');
        }
      } catch (error) {
        console.error('❌ Error fetching dropdown data:', error);
        console.error('❌ Error details:', error.response?.data || error.message);
      }
    };

    fetchDropdownData();
  }, []);

  // Export Function with Download Logging
  const exportToExcel = async () => {
    try {
      let dataToExport = [];
      let filename = "";
      let headers = [];
      
      switch(activeTab) {
        case "price":
          if (mainTab === "purchase") {
            headers = ["Invoice Date", "Invoice No", "PO No", "Supplier", "Product", "Master Price", "PO Price", "Invoice Price", "Deviation", "Deviation %", "Status"];
            dataToExport = data.map(item => [
              new Date(item.invoiceDate).toLocaleDateString(),
              item.invoiceNumber,
              item.poNumber,
              item.supplierName,
              item.productName,
              item.masterPrice,
              item.poPrice,
              item.invoicePrice,
              item.priceDeviation,
              item.deviationPercentage,
              item.status
            ]);
          } else {
            headers = ["Date", "Product", "Supplier", "Planned Price", "Actual Price", "Deviation", "Remarks"];
            dataToExport = data.map(item => [
              new Date(item.date).toLocaleDateString(),
              item.product,
              item.supplier,
              item.plannedPrice, item.actualPrice, item.deviation, item.remarks
            ]);
          }
          filename = `${mainTab}_Price_Deviation_Report.csv`;
          break;
        
        case "quantity":
          headers = ["GRN Date", "GRN No", "PO No", "Supplier", "Product", "Ordered Qty", "Received Qty", "Damaged Qty", "Accepted Qty", "Deviation", "Deviation %", "Status"];
          dataToExport = data.map(item => [
            new Date(item.grnDate).toLocaleDateString(),
            item.grnNumber,
            item.poNumber,
            item.supplierName,
            item.productName,
            item.orderedQuantity,
            item.receivedQuantity,
            item.damagedQuantity,
            item.acceptedQuantity,
            item.quantityDeviation,
            item.deviationPercentage,
            item.status
          ]);
          filename = `${mainTab}_Quantity_Deviation_Report.csv`;
          break;
        
        case "credit":
          headers = mainTab === "sales" 
            ? ["Date", "Customer", "Total Sale", "Cash Received", "Credit Given", "Credit %", "Remarks"]
            : ["Date", "Supplier", "Total Purchase", "Cash Paid", "Credit Taken", "Credit %", "Remarks"];
          dataToExport = data.map(item => [
            new Date(item.date).toLocaleDateString(),
            mainTab === "sales" ? item.customer : item.supplier,
            mainTab === "sales" ? item.totalSale : item.totalPurchase,
            mainTab === "sales" ? item.cashReceived : item.cashPaid,
            mainTab === "sales" ? item.creditGiven : item.creditTaken,
            item.deviation.toFixed(1), item.remarks
          ]);
          filename = `${mainTab}_Credit_Deviation_Report.csv`;
          break;
        
        case "payment":
          headers = mainTab === "sales" 
            ? ["Customer", "Amount", "Due Date", "Actual Date", "Delay Days", "Remarks"]
            : ["Supplier", "Amount", "Due Date", "Actual Date", "Delay Days", "Remarks"];
          dataToExport = data.map(item => [
            mainTab === "sales" ? item.customer : item.supplier,
            item.amount, new Date(item.dueDate).toLocaleDateString(),
            new Date(item.actualDate).toLocaleDateString(),
            item.delayDays, item.remarks
          ]);
          filename = `${mainTab}_Payment_Deviation_Report.csv`;
          break;

        case "discount":
          if (mainTab === "purchase") {
            headers = ["Invoice Date", "Invoice No", "PO No", "Supplier", "Product", "PO Floating Discount", "Invoice Floating Discount", "Deviation", "Amount Impact", "Status"];
            dataToExport = data.map(item => [
              new Date(item.invoiceDate).toLocaleDateString(),
              item.invoiceNumber,
              item.poNumber,
              item.supplierName,
              item.productName,
              item.poFloatingDiscount,
              item.invoiceFloatingDiscount,
              item.discountDeviation,
              item.amountImpact,
              item.status
            ]);
          } else {
            headers = ["Date", "Dealer", "Discount Level", "Schema", "Discount Remark", "Remarks", "Final Remark"];
            dataToExport = data.map(item => [
              new Date(item.date).toLocaleDateString(),
              item.dealer, item.discountLevel, item.schema, item.discountRemark, item.remarks, item.finalRemark
            ]);
          }
          filename = `${mainTab}_Discount_Deviation_Report.csv`;
          break;

        case "dispatch":
          headers = ["Order Date", "Order No", "Dealer", "Product", "Ordered Qty", "Dispatched Qty", "Reduced Qty", "Reason", "New Order Created", "New Order No", "Order Status"];
          dataToExport = data.map(item => [
            item.orderDate ? new Date(item.orderDate).toLocaleDateString() : '',
            item.orderNumber,
            item.dealerName,
            item.productName,
            item.originalQty,
            item.dispatchedQty,
            item.reducedQty,
            item.reason || '',
            item.newOrderCreated ? 'Yes' : 'No',
            item.newOrderNumber || '',
            item.orderStatus
          ]);
          filename = `Dispatch_Deviation_Report.csv`;
          break;
      }
      
      if (dataToExport.length === 0) {
        alert("No data available to export for the current filters.");
        return;
      }

      // Build real .xlsx rows so the export matches the button label
      const exportRows = dataToExport.map((row) =>
        Object.fromEntries(headers.map((h, i) => [h, row[i] ?? '']))
      );

      // Use download logger for tracking
      await downloadExcelWithLogging(
        exportRows,
        filename.replace(/\.csv$/i, '.xlsx'),
        "Price Deviation Report",
        `${mainTab.charAt(0).toUpperCase() + mainTab.slice(1)} ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Deviation Report`,
        "EXCEL",
        {
          type: mainTab,
          tab: activeTab,
          fromDate: dateRange.fromDate,
          toDate: dateRange.toDate,
          searchTerm: searchTerm,
          recordCount: exportRows.length
        }
      );
      
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Error exporting data: ' + error.message);
    }
  };


  return (
    <div className="min-h-screen p-6 bg-gray-50">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
              <FileText className="text-blue-600" />
              Deviation Report
            </h1>
            <p className="mt-2 text-gray-600">Track and analyze sales & purchase deviations</p>
          </div>
          <button
            onClick={exportToExcel}
            className="flex items-center gap-2 px-4 py-2 text-white transition-colors bg-green-600 rounded-lg hover:bg-green-700"
          >
            <Download size={20} />
            Export to Excel
          </button>
        </div>

        {/* Main Tab Selection - Sales vs Purchase */}
        <div className="mb-6">
          <div className="flex gap-4">
            <button
              onClick={() => {
                setMainTab("sales");
                setActiveTab("price");
              }}
              className={`px-8 py-4 rounded-lg font-medium flex items-center gap-3 transition-colors ${
                mainTab === "sales" 
                ? "bg-blue-600 text-white shadow-md" 
                : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
              }`}
            >
              <ShoppingCart size={24} />
              Sales Deviation
            </button>
            <button
              onClick={() => {
                setMainTab("purchase");
                setActiveTab("price");
              }}
              className={`px-8 py-4 rounded-lg font-medium flex items-center gap-3 transition-colors ${
                mainTab === "purchase" 
                ? "bg-blue-600 text-white shadow-md" 
                : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
              }`}
            >
              <Truck size={24} />
              Purchase Deviation
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 bg-white border rounded-lg shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">From Date</label>
              <div className="relative">
                <Calendar className="absolute text-gray-400 transform -translate-y-1/2 left-3 top-1/2" size={20} />
                <input
                  type="date"
                  value={dateRange.fromDate}
                  onChange={(e) => setDateRange({...dateRange, fromDate: e.target.value})}
                  className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">To Date</label>
              <div className="relative">
                <Calendar className="absolute text-gray-400 transform -translate-y-1/2 left-3 top-1/2" size={20} />
                <input
                  type="date"
                  value={dateRange.toDate}
                  onChange={(e) => setDateRange({...dateRange, toDate: e.target.value})}
                  className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">Search</label>
              <div className="relative">
                <Search className="absolute text-gray-400 transform -translate-y-1/2 left-3 top-1/2" size={20} />
                <input
                  type="text"
                  placeholder="Product, Invoice..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters({...filters, status: e.target.value})}
                className="w-full py-2 px-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Status</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Paid">Paid</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {mainTab === "purchase" ? (
              <SearchableDropdown
                label="Supplier"
                options={suppliers}
                value={filters.supplier}
                onChange={(value) => setFilters({...filters, supplier: value})}
                placeholder="All Suppliers"
                displayKey="name"
                valueKey="_id"
              />
            ) : (
              <SearchableDropdown
                label="Dealer"
                options={dealers}
                value={filters.dealer}
                onChange={(value) => setFilters({...filters, dealer: value})}
                placeholder="All Dealers"
                displayKey="name"
                valueKey="_id"
              />
            )}

            <SearchableDropdown
              label="Product"
              options={products}
              value={filters.product}
              onChange={(value) => setFilters({...filters, product: value})}
              placeholder="All Products"
              displayKey="itemName"
              valueKey="_id"
            />

            {(activeTab === "price" || activeTab === "quantity" || activeTab === "discount") && (
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">Deviation Range</label>
                <select
                  value={filters.deviationRange}
                  onChange={(e) => setFilters({...filters, deviationRange: e.target.value})}
                  className="w-full py-2 px-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Deviations</option>
                  <option value="0-5">0-5% Deviation</option>
                  <option value="5-10">5-10% Deviation</option>
                  <option value="10-20">10-20% Deviation</option>
                  <option value="20+">20%+ Deviation</option>
                </select>
              </div>
            )}

            <div className="flex items-end">
              <button
                onClick={() => {
                  setDateRange({ fromDate: "", toDate: "" });
                  setSearchTerm("");
                  setFilters({ supplier: "", dealer: "", status: "", deviationRange: "all", product: "" });
                }}
                className="w-full py-2 px-4 text-gray-700 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sub Tabs - Price/Credit/Payment/Discount Deviations */}
      <div className="overflow-hidden bg-white border rounded-lg shadow-sm">
        <div className="border-b border-gray-200">
          <nav className="flex">
            <button
              onClick={() => setActiveTab("price")}
              className={`px-6 py-4 font-medium flex items-center gap-2 ${
                activeTab === "price" 
                ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              <IndianRupee size={20} />
              Price Deviation
            </button>
            {mainTab === "purchase" && (
              <button
                onClick={() => setActiveTab("quantity")}
                className={`px-6 py-4 font-medium flex items-center gap-2 ${
                  activeTab === "quantity" 
                  ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                <ShoppingCart size={20} />
                Quantity Deviation
              </button>
            )}
            <button
              onClick={() => setActiveTab("discount")}
              className={`px-6 py-4 font-medium flex items-center gap-2 ${
                activeTab === "discount" 
                ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              <IndianRupee size={20} />
              Discount Deviation
            </button>
            <button
              onClick={() => setActiveTab("credit")}
              className={`px-6 py-4 font-medium flex items-center gap-2 ${
                activeTab === "credit" 
                ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              <CreditCard size={20} />
              Credit Limit Deviation
            </button>
            <button
              onClick={() => setActiveTab("payment")}
              className={`px-6 py-4 font-medium flex items-center gap-2 ${
                activeTab === "payment" 
                ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              <Clock size={20} />
              Payment Deviation
            </button>
            {mainTab === "sales" && (
              <button
                onClick={() => setActiveTab("dispatch")}
                className={`px-6 py-4 font-medium flex items-center gap-2 ${
                  activeTab === "dispatch" 
                  ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50" 
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                <Truck size={20} />
                Dispatch Deviation
              </button>
            )}
          </nav>
        </div>

        <div className="p-6">
          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <span className="ml-2 text-gray-600">Loading deviation data...</span>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="text-center py-12">
              <div className="text-red-600 mb-4">
                <AlertTriangle className="w-12 h-12 mx-auto mb-2" />
                <p className="text-lg font-medium">Error Loading Data</p>
                <p className="text-sm">{error}</p>
              </div>
              <button
                onClick={fetchData}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {/* Price Deviation Tab */}
          {activeTab === "price" && !loading && !error && (
            <div>
              {mainTab === "purchase" ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="p-4 font-medium text-left text-gray-900">Invoice Date</th>
                        <th className="p-4 font-medium text-left text-gray-900">Invoice No</th>
                        <th className="p-4 font-medium text-left text-gray-900">PO No</th>
                        <th className="p-4 font-medium text-left text-gray-900">Supplier</th>
                        <th className="p-4 font-medium text-left text-gray-900">Product</th>
                        <th className="p-4 font-medium text-right text-gray-900">Master Price</th>
                        <th className="p-4 font-medium text-right text-gray-900">PO Price</th>
                        <th className="p-4 font-medium text-right text-gray-900">Invoice Price</th>
                        <th className="p-4 font-medium text-right text-gray-900">Deviation</th>
                        <th className="p-4 font-medium text-right text-gray-900">Deviation %</th>
                        <th className="p-4 font-medium text-left text-gray-900">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((item, index) => (
                        <tr key={item._id || index} className="border-b hover:bg-gray-50">
                          <td className="p-4">{new Date(item.invoiceDate).toLocaleDateString()}</td>
                          <td className="p-4 font-medium text-blue-600">{item.invoiceNumber}</td>
                          <td className="p-4 text-gray-600">{item.poNumber}</td>
                          <td className="p-4">{item.supplierName}</td>
                          <td className="p-4 font-medium">{item.productName}</td>
                          <td className="p-4 text-right">
                            <span className="text-purple-600 font-medium">
                              ₹{(item.masterPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="text-blue-600">
                              ₹{(item.poPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="font-medium">
                              ₹{(item.invoicePrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`flex items-center justify-end gap-1 font-semibold ${
                              (item.priceDeviation || 0) > 0 ? 'text-red-600' : 
                              (item.priceDeviation || 0) < 0 ? 'text-green-600' : 'text-gray-600'
                            }`}>
                              {(item.priceDeviation || 0) > 0 ? <TrendingUp size={16} /> : 
                               (item.priceDeviation || 0) < 0 ? <TrendingDown size={16} /> : null}
                              ₹{Math.abs(item.priceDeviation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`px-2 py-1 rounded text-sm font-medium ${
                              Math.abs(item.deviationPercentage || 0) > 10 ? 'bg-red-100 text-red-800' : 
                              Math.abs(item.deviationPercentage || 0) > 5 ? 'bg-yellow-100 text-yellow-800' : 
                              'bg-green-100 text-green-800'
                            }`}>
                              {(item.deviationPercentage || 0) > 0 ? '+' : ''}{(item.deviationPercentage || 0).toFixed(2)}%
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              item.status === 'Paid' ? 'bg-green-100 text-green-800' :
                              item.status === 'Approved' ? 'bg-blue-100 text-blue-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {data.length === 0 && (
                    <div className="py-8 text-center text-gray-500">
                      <p>No purchase price deviation records found.</p>
                      <p className="text-sm">Try adjusting your filters or create some purchase invoices first.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="p-4 font-medium text-left text-gray-900">Date</th>
                        <th className="p-4 font-medium text-left text-gray-900">Product</th>
                        <th className="p-4 font-medium text-left text-gray-900">Supplier</th>
                        <th className="p-4 font-medium text-right text-gray-900">Planned Price</th>
                        <th className="p-4 font-medium text-right text-gray-900">Actual Price</th>
                        <th className="p-4 font-medium text-right text-gray-900">Deviation</th>
                        <th className="p-4 font-medium text-left text-gray-900">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-gray-50">
                          <td className="p-4">{new Date(item.date).toLocaleDateString()}</td>
                          <td className="p-4 font-medium">{item.product}</td>
                          <td className="p-4">{item.supplier}</td>
                          <td className="p-4 text-right">₹{(item.plannedPrice || 0).toLocaleString()}</td>
                          <td className="p-4 text-right">₹{(item.actualPrice || 0).toLocaleString()}</td>
                          <td className="p-4 text-right">
                            <span className={`flex items-center justify-end gap-1 ${
                              (item.deviation || 0) < 0 ? 'text-red-600' : 'text-green-600'
                            }`}>
                              {(item.deviation || 0) < 0 ? <TrendingDown size={16} /> : <TrendingUp size={16} />}
                              ₹{Math.abs(item.deviation || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="max-w-xs p-4">
                            <div className="truncate" title={item.remarks}>
                              {item.remarks}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {data.length === 0 && (
                    <div className="py-8 text-center text-gray-500">
                      <p>No {mainTab} price deviation records found.</p>
                      <p className="text-sm">Try adjusting your filters or create some orders first.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Quantity Deviation Tab - Purchase Only */}
          {activeTab === "quantity" && mainTab === "purchase" && !loading && !error && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="p-4 font-medium text-left text-gray-900">GRN Date</th>
                      <th className="p-4 font-medium text-left text-gray-900">GRN No</th>
                      <th className="p-4 font-medium text-left text-gray-900">PO No</th>
                      <th className="p-4 font-medium text-left text-gray-900">Supplier</th>
                      <th className="p-4 font-medium text-left text-gray-900">Product</th>
                      <th className="p-4 font-medium text-right text-gray-900">Ordered Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Received Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Damaged Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Accepted Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Deviation</th>
                      <th className="p-4 font-medium text-right text-gray-900">Deviation %</th>
                      <th className="p-4 font-medium text-left text-gray-900">Item Status</th>
                      <th className="p-4 font-medium text-left text-gray-900">GRN Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item, index) => {
                      // Calculate per-item status
                      let itemStatus = 'Exact Match';
                      let itemStatusColor = 'bg-green-100 text-green-800';
                      
                      if (item.acceptedQuantity < item.orderedQuantity) {
                        itemStatus = 'Short Delivery';
                        itemStatusColor = 'bg-red-100 text-red-800';
                      } else if (item.acceptedQuantity > item.orderedQuantity) {
                        itemStatus = 'Over Delivery';
                        itemStatusColor = 'bg-blue-100 text-blue-800';
                      }
                      
                      return (
                        <tr key={item._id || index} className="border-b hover:bg-gray-50">
                          <td className="p-4">{new Date(item.grnDate).toLocaleDateString()}</td>
                          <td className="p-4 font-medium text-blue-600">{item.grnNumber}</td>
                          <td className="p-4 text-gray-600">{item.poNumber}</td>
                          <td className="p-4">{item.supplierName}</td>
                          <td className="p-4 font-medium">{item.productName}</td>
                          <td className="p-4 text-right">
                            <span className="font-medium text-blue-600">
                              {(item.orderedQuantity || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="font-medium">
                              {(item.receivedQuantity || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`font-medium ${(item.damagedQuantity || 0) > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                              {(item.damagedQuantity || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="font-medium text-green-600">
                              {(item.acceptedQuantity || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`flex items-center justify-end gap-1 font-semibold ${
                              (item.quantityDeviation || 0) < 0 ? 'text-red-600' : 
                              (item.quantityDeviation || 0) > 0 ? 'text-blue-600' : 'text-gray-600'
                            }`}>
                              {(item.quantityDeviation || 0) < 0 ? <TrendingDown size={16} /> : 
                               (item.quantityDeviation || 0) > 0 ? <TrendingUp size={16} /> : null}
                              {(item.quantityDeviation || 0) > 0 ? '+' : ''}{(item.quantityDeviation || 0).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`px-2 py-1 rounded text-sm font-medium ${
                              Math.abs(item.deviationPercentage || 0) > 10 ? 'bg-red-100 text-red-800' : 
                              Math.abs(item.deviationPercentage || 0) > 5 ? 'bg-yellow-100 text-yellow-800' : 
                              Math.abs(item.deviationPercentage || 0) > 0 ? 'bg-blue-100 text-blue-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {(item.deviationPercentage || 0) > 0 ? '+' : ''}{(item.deviationPercentage || 0).toFixed(2)}%
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${itemStatusColor}`}>
                              {itemStatus}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              item.status === 'Completed' ? 'bg-green-100 text-green-800' :
                              item.status === 'Received' ? 'bg-blue-100 text-blue-800' :
                              item.status === 'Partially Received' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {data.length === 0 && (
                  <div className="py-8 text-center text-gray-500">
                    <p>No quantity deviation records found.</p>
                    <p className="text-sm">Try adjusting your filters or create some GRNs first.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Credit Limit Deviation Tab */}
          {activeTab === "credit" && !loading && !error && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="p-4 font-medium text-left text-gray-900">Date</th>
                      <th className="p-4 font-medium text-left text-gray-900">
                        {mainTab === "sales" ? "Customer" : "Supplier"}
                      </th>
                      <th className="p-4 font-medium text-right text-gray-900">
                        {mainTab === "sales" ? "Total Sale" : "Total Purchase"}
                      </th>
                      <th className="p-4 font-medium text-right text-gray-900">
                        {mainTab === "sales" ? "Cash Received" : "Cash Paid"}
                      </th>
                      <th className="p-4 font-medium text-right text-gray-900">
                        {mainTab === "sales" ? "Credit Given" : "Credit Taken"}
                      </th>
                      <th className="p-4 font-medium text-right text-gray-900">Credit %</th>
                      <th className="p-4 font-medium text-left text-gray-900">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-4">{new Date(item.date).toLocaleDateString()}</td>
                        <td className="p-4 font-medium">{mainTab === "sales" ? item.customer : item.supplier}</td>
                        <td className="p-4 text-right">
                          ₹{((mainTab === "sales" ? item.totalSale : item.totalPurchase) || 0).toLocaleString()}
                        </td>
                        <td className="p-4 text-right text-green-600">
                          ₹{((mainTab === "sales" ? item.cashReceived : item.cashPaid) || 0).toLocaleString()}
                        </td>
                        <td className="p-4 text-right text-orange-600">
                          ₹{((mainTab === "sales" ? item.creditGiven : item.creditTaken) || 0).toLocaleString()}
                        </td>
                        <td className="p-4 text-right">
                          <span className={`px-2 py-1 rounded text-sm ${
                            (item.deviation || 0) > 50 ? 'bg-red-100 text-red-800' : 
                            (item.deviation || 0) > 30 ? 'bg-yellow-100 text-yellow-800' : 
                            'bg-green-100 text-green-800'
                          }`}>
                            {(item.deviation || 0).toFixed(1)}%
                          </span>
                        </td>
                        <td className="max-w-xs p-4">
                          <div className="truncate" title={item.remarks}>
                            {item.remarks}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {data.length === 0 && (
                  <div className="py-8 text-center text-gray-500">
                    <p>No {mainTab} credit deviation records found.</p>
                    <p className="text-sm">Try adjusting your filters or create some invoices first.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Payment Deviation Tab */}
          {activeTab === "payment" && !loading && !error && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="p-4 font-medium text-left text-gray-900">
                        {mainTab === "sales" ? "Customer" : "Supplier"}
                      </th>
                      <th className="p-4 font-medium text-right text-gray-900">Amount</th>
                      <th className="p-4 font-medium text-left text-gray-900">Due Date</th>
                      <th className="p-4 font-medium text-left text-gray-900">Actual Date</th>
                      <th className="p-4 font-medium text-center text-gray-900">Delay</th>
                      <th className="p-4 font-medium text-left text-gray-900">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id} className="border-b hover:bg-gray-50">
                        <td className="p-4 font-medium">{mainTab === "sales" ? item.customer : item.supplier}</td>
                        <td className="p-4 text-right">₹{(item.amount || 0).toLocaleString()}</td>
                        <td className="p-4">{new Date(item.dueDate).toLocaleDateString()}</td>
                        <td className="p-4">{new Date(item.actualDate).toLocaleDateString()}</td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-1 rounded text-sm flex items-center justify-center gap-1 ${
                            (item.delayDays || 0) > 10 ? 'bg-red-100 text-red-800' : 
                            (item.delayDays || 0) > 5 ? 'bg-yellow-100 text-yellow-800' : 
                            (item.delayDays || 0) > 0 ? 'bg-orange-100 text-orange-800' : 
                            'bg-green-100 text-green-800'
                          }`}>
                            <AlertTriangle size={14} />
                            {(item.delayDays || 0) > 0 ? `${item.delayDays} days` : 'On Time'}
                          </span>
                        </td>
                        <td className="max-w-xs p-4">
                          <div className="truncate" title={item.remarks}>
                            {item.remarks}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {data.length === 0 && (
                  <div className="py-8 text-center text-gray-500">
                    <p>No {mainTab} payment deviation records found.</p>
                    <p className="text-sm">Try adjusting your filters or create some invoices first.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Discount Deviation Tab */}
          {activeTab === "discount" && !loading && !error && (
            <div>
              {mainTab === "purchase" ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="p-4 font-medium text-left text-gray-900">Invoice Date</th>
                        <th className="p-4 font-medium text-left text-gray-900">Invoice No</th>
                        <th className="p-4 font-medium text-left text-gray-900">PO No</th>
                        <th className="p-4 font-medium text-left text-gray-900">Supplier</th>
                        <th className="p-4 font-medium text-left text-gray-900">Product</th>
                        <th className="p-4 font-medium text-right text-gray-900">PO Floating Discount</th>
                        <th className="p-4 font-medium text-right text-gray-900">Invoice Floating Discount</th>
                        <th className="p-4 font-medium text-right text-gray-900">Deviation</th>
                        <th className="p-4 font-medium text-right text-gray-900">Amount Impact</th>
                        <th className="p-4 font-medium text-left text-gray-900">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((item, index) => (
                        <tr key={item._id || index} className="border-b hover:bg-gray-50">
                          <td className="p-4">{new Date(item.invoiceDate).toLocaleDateString()}</td>
                          <td className="p-4 font-medium text-blue-600">{item.invoiceNumber}</td>
                          <td className="p-4 text-gray-600">{item.poNumber}</td>
                          <td className="p-4">{item.supplierName}</td>
                          <td className="p-4 font-medium">{item.productName}</td>
                          <td className="p-4 text-right">
                            <span className="text-blue-600 font-medium">
                              {(item.poFloatingDiscount || 0).toFixed(2)}%
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="text-green-600 font-medium">
                              {(item.invoiceFloatingDiscount || 0).toFixed(2)}%
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`px-2 py-1 rounded text-sm font-medium ${
                              (item.discountDeviation || 0) < 0 ? 'bg-red-100 text-red-800' : 
                              (item.discountDeviation || 0) > 0 ? 'bg-green-100 text-green-800' : 
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {(item.discountDeviation || 0) > 0 ? '+' : ''}{(item.discountDeviation || 0).toFixed(2)}%
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={`font-semibold ${
                              (item.amountImpact || 0) > 0 ? 'text-green-600' : 
                              (item.amountImpact || 0) < 0 ? 'text-red-600' : 'text-gray-600'
                            }`}>
                              {(item.amountImpact || 0) > 0 ? '+' : ''}₹{Math.abs(item.amountImpact || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              item.status === 'Paid' ? 'bg-green-100 text-green-800' :
                              item.status === 'Approved' ? 'bg-blue-100 text-blue-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {data.length === 0 && (
                    <div className="py-8 text-center text-gray-500">
                      <p>No purchase discount deviation records found.</p>
                      <p className="text-sm">Try adjusting your filters or create some purchase invoices with floating discounts.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="p-4 font-medium text-left text-gray-900">Date</th>
                        <th className="p-4 font-medium text-left text-gray-900">Dealer</th>
                        <th className="p-4 font-medium text-right text-gray-900">Discount Level</th>
                        <th className="p-4 font-medium text-left text-gray-900">Schema</th>
                        <th className="p-4 font-medium text-left text-gray-900">Discount Remark</th>
                        <th className="p-4 font-medium text-left text-gray-900">Remarks</th>
                        <th className="p-4 font-medium text-left text-gray-900">Final Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-gray-50">
                          <td className="p-4">{new Date(item.date).toLocaleDateString()}</td>
                          <td className="p-4 font-medium">{item.dealer}</td>
                          <td className="p-4 text-right">{item.discountLevel}%</td>
                          <td className="p-4">{item.schema}</td>
                          <td className="p-4">{item.discountRemark}</td>
                          <td className="max-w-xs p-4">
                            <div className="truncate" title={item.remarks}>
                              {item.remarks}
                            </div>
                          </td>
                          <td className="max-w-xs p-4">
                            <div className="truncate" title={item.finalRemark}>
                              {item.finalRemark}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {data.length === 0 && (
                    <div className="py-8 text-center text-gray-500">
                      <p>No {mainTab} discount deviation records found.</p>
                      <p className="text-sm">Try adjusting your filters or create some orders first.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Dispatch Deviation Tab - Sales Only */}
          {activeTab === "dispatch" && mainTab === "sales" && !loading && !error && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="p-4 font-medium text-left text-gray-900">Order Date</th>
                      <th className="p-4 font-medium text-left text-gray-900">Order No</th>
                      <th className="p-4 font-medium text-left text-gray-900">Dealer</th>
                      <th className="p-4 font-medium text-left text-gray-900">Product</th>
                      <th className="p-4 font-medium text-right text-gray-900">Ordered Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Dispatched Qty</th>
                      <th className="p-4 font-medium text-right text-gray-900">Reduced Qty</th>
                      <th className="p-4 font-medium text-left text-gray-900">Reason</th>
                      <th className="p-4 font-medium text-left text-gray-900">New Order</th>
                      <th className="p-4 font-medium text-left text-gray-900">Order Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item, index) => (
                      <tr key={item._id || index} className="border-b hover:bg-gray-50">
                        <td className="p-4 text-sm text-gray-600">
                          {item.orderDate ? new Date(item.orderDate).toLocaleDateString('en-GB') : '-'}
                        </td>
                        <td className="p-4 font-medium text-blue-600">{item.orderNumber}</td>
                        <td className="p-4">{item.dealerName}</td>
                        <td className="p-4 font-medium">{item.productName}</td>
                        <td className="p-4 text-right">
                          <span className="font-medium text-blue-600">{item.originalQty}</span>
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-medium text-green-600">{item.dispatchedQty}</span>
                        </td>
                        <td className="p-4 text-right">
                          <span className="flex items-center justify-end gap-1 font-semibold text-red-600">
                            <TrendingDown size={14} />
                            {item.reducedQty}
                          </span>
                        </td>
                        <td className="p-4 max-w-xs">
                          <div className="truncate text-sm text-gray-700" title={item.reason}>
                            {item.reason || '-'}
                          </div>
                        </td>
                        <td className="p-4">
                          {item.newOrderCreated ? (
                            <span className="text-xs font-medium text-blue-700 bg-blue-100 px-2 py-1 rounded">
                              {item.newOrderNumber || 'Yes'}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">No</span>
                          )}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            item.orderStatus === 'Delivered' ? 'bg-green-100 text-green-800' :
                            item.orderStatus === 'Confirmed' ? 'bg-blue-100 text-blue-800' :
                            item.orderStatus === 'Cancelled' ? 'bg-red-100 text-red-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {item.orderStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.length === 0 && (
                  <div className="py-8 text-center text-gray-500">
                    <p>No dispatch deviation records found.</p>
                    <p className="text-sm">Dispatch deviations are created when a confirmed order's quantity is reduced during partial dispatch.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pagination Controls */}
          {!loading && !error && data.length > 0 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.currentPage - 1) * pagination.limit) + 1} to {Math.min(pagination.currentPage * pagination.limit, pagination.totalCount)} of {pagination.totalCount} results
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700">Rows per page:</label>
                  <select 
                    value={pagination.limit} 
                    onChange={(e) => {
                      const newLimit = parseInt(e.target.value);
                      setPagination(prev => ({ ...prev, limit: newLimit, currentPage: 1 }));
                      fetchData(1);
                    }}
                    className="px-2 py-1 border border-gray-300 rounded text-sm"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchData(pagination.currentPage - 1)}
                  disabled={!pagination.hasPrevPage}
                  className={`px-3 py-1 text-sm rounded ${
                    pagination.hasPrevPage 
                      ? 'bg-gray-200 hover:bg-gray-300 text-gray-700' 
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  Previous
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    let pageNum;
                    if (pagination.totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (pagination.currentPage >= pagination.totalPages - 2) {
                      pageNum = pagination.totalPages - 4 + i;
                    } else {
                      pageNum = pagination.currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => fetchData(pageNum)}
                        className={`px-3 py-1 text-sm rounded ${
                          pageNum === pagination.currentPage
                            ? 'bg-blue-500 text-white'
                            : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => fetchData(pagination.currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  className={`px-3 py-1 text-sm rounded ${
                    pagination.hasNextPage 
                      ? 'bg-gray-200 hover:bg-gray-300 text-gray-700' 
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DeviationReport;