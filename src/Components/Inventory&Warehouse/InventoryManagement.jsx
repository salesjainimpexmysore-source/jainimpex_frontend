import React, { useState } from "react";
import { Package, RotateCcw, FileText, TrendingUp } from "lucide-react";
import Stock from "./Stock";
import ManualStockAdjustment from "./ManualStockAdjustment";

const InventoryManagement = () => {
  const [activeTab, setActiveTab] = useState("stock");

  const tabs = [
    {
      id: "stock",
      name: "Stock Overview",
      icon: Package,
      component: Stock,
      description: "View current stock levels and movement history"
    },
    {
      id: "adjustment",
      name: "Manual Adjustments",
      icon: RotateCcw,
      component: ManualStockAdjustment,
      description: "Create manual stock adjustments and corrections"
    }
  ];

  const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component || Stock;

  const renderActiveComponent = () => {
    if (activeTab === "stock") {
      return <Stock onNavigateToAdjustment={() => setActiveTab("adjustment")} />;
    } else if (activeTab === "adjustment") {
      return <ManualStockAdjustment />;
    }
    return <Stock onNavigateToAdjustment={() => setActiveTab("adjustment")} />;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Package className="text-blue-600" size={24} />
              </div>
              <h1 className="text-xl font-semibold text-gray-900">
                Inventory Management
              </h1>
            </div>
            
            <nav className="flex space-x-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                      activeTab === tab.id
                        ? "bg-blue-100 text-blue-700 border border-blue-200"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                    }`}
                    title={tab.description}
                  >
                    <Icon size={16} />
                    {tab.name}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto">
        {renderActiveComponent()}
      </div>
    </div>
  );
};

export default InventoryManagement;