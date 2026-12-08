import React, { useState } from "react";
import { Package, RotateCcw } from "lucide-react";
import Stock from "./Stock";
import ManualStockAdjustment from "./ManualStockAdjustment";

const StockWithAdjustment = () => {
  const [activeView, setActiveView] = useState("stock");

  if (activeView === "adjustment") {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Navigation Header */}
        <div className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveView("stock")}
                  className="flex items-center gap-2 text-blue-600 hover:text-blue-800"
                >
                  <Package size={20} />
                  ← Back to Stock
                </button>
              </div>
              
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <RotateCcw className="text-blue-600" size={20} />
                </div>
                <h1 className="text-xl font-semibold text-gray-900">
                  Manual Stock Adjustment
                </h1>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <ManualStockAdjustment />
      </div>
    );
  }

  return <Stock onNavigateToAdjustment={() => setActiveView("adjustment")} />;
};

export default StockWithAdjustment;