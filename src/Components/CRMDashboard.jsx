import React, { useState, useMemo } from "react";
import {
  Users,
  Package,
  ShoppingCart,
  Truck,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  BarChart3,
  PieChart,
  Activity,
  Building2,
  UserCheck,
  FileText,
  Calculator,
  Calendar,
  Bell,
  Settings,
} from "lucide-react";

const CRMDashboard = () => {
  const [userRole, setUserRole] = useState("admin"); // admin, sub_admin, super_admin
  const [selectedPeriod, setSelectedPeriod] = useState("month");

  // Mock data - replace with real API calls
  const dashboardData = {
    sales: {
      totalOrders: 1247,
      totalValue: 45678900,
      pendingOrders: 23,
      todayOrders: 45,
    },
    inventory: {
      totalProducts: 2847,
      lowStock: 34,
      outOfStock: 12,
      totalWarehouses: 5,
    },
    dealers: {
      totalDealers: 456,
      activeDealers: 398,
      newThisMonth: 12,
      outstandingAmount: 12456789,
    },
    finance: {
      totalReceivables: 23456789,
      totalPayables: 8765432,
      overduePayments: 45,
      todayCollection: 234567,
    },
  };

  const recentActivities = [
    {
      id: 1,
      type: "order",
      message: "New order from Rajesh Traders - ₹45,600",
      time: "10 mins ago",
    },
    {
      id: 2,
      type: "payment",
      message: "Payment received from Kumar Enterprises - ₹1,25,000",
      time: "25 mins ago",
    },
    {
      id: 3,
      type: "stock",
      message: "Low stock alert: Hindware Basin Model HW-101",
      time: "1 hour ago",
    },
    {
      id: 4,
      type: "dealer",
      message: "New dealer registration: Sharma Plumbing Works",
      time: "2 hours ago",
    },
  ];

  const StatCard = ({ title, value, icon: Icon, trend, color = "blue" }) => {
    const colorClasses = {
      blue: "bg-blue-50 border-blue-200 text-blue-600",
      green: "bg-green-50 border-green-200 text-green-600",
      orange: "bg-orange-50 border-orange-200 text-orange-600",
      red: "bg-red-50 border-red-200 text-red-600",
      purple: "bg-purple-50 border-purple-200 text-purple-600",
    };

    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
            {trend && (
              <p
                className={`text-sm mt-1 ${
                  trend > 0 ? "text-green-600" : "text-red-600"
                }`}
              >
                {trend > 0 ? "+" : ""}
                {trend}% from last month
              </p>
            )}
          </div>
          <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
            <Icon size={24} />
          </div>
        </div>
      </div>
    );
  };

  const QuickActionCard = ({ title, description, icon: Icon, onClick }) => (
    <div
      className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow cursor-pointer"
      onClick={onClick}
    >
      <div className="flex items-center space-x-3">
        <div className="bg-[#EF7F1B]/10 p-2 rounded-lg">
          <Icon size={20} className="text-blue-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">{title}</h3>
          <p className="text-sm text-gray-600">{description}</p>
        </div>
      </div>
    </div>
  );

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const roleBasedFeatures = useMemo(() => {
    const features = {
      super_admin: {
        canViewAll: true,
        quickActions: [
          {
            title: "User Management",
            description: "Manage roles & permissions",
            icon: Users,
          },
          {
            title: "System Settings",
            description: "Configure system parameters",
            icon: Settings,
          },
          {
            title: "Audit Logs",
            description: "View system activity logs",
            icon: FileText,
          },
          {
            title: "Master Setup",
            description: "Configure master data",
            icon: Building2,
          },
        ],
      },
      admin: {
        canViewAll: true,
        quickActions: [
          {
            title: "Add New Product",
            description: "Create product master",
            icon: Package,
          },
          {
            title: "Create Sales Order",
            description: "New sales order entry",
            icon: ShoppingCart,
          },
          {
            title: "Process GRN",
            description: "Goods receipt note",
            icon: Truck,
          },
          {
            title: "Generate Reports",
            description: "View business reports",
            icon: BarChart3,
          },
        ],
      },
      sub_admin: {
        canViewAll: false,
        restrictedView: "assigned_regions",
        quickActions: [
          {
            title: "Dealer Follow-up",
            description: "Track assigned dealers",
            icon: UserCheck,
          },
          {
            title: "Sales Tracking",
            description: "Monitor territory sales",
            icon: TrendingUp,
          },
          {
            title: "Collection Updates",
            description: "Update payment status",
            icon: DollarSign,
          },
          {
            title: "Visit Reports",
            description: "Sales executive visits",
            icon: Calendar,
          },
        ],
      },
    };
    return features[userRole] || features.admin;
  }, [userRole]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Jain Impex CRM Dashboard
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Sanitary Ware & Plumbing Products
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <select
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
              >
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
              <select
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-blue-50"
                value={userRole}
                onChange={(e) => setUserRole(e.target.value)}
              >
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="sub_admin">Sub Admin</option>
              </select>
              <button className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                <Bell size={16} className="inline mr-2" />
                Notifications
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-6">
        {/* Role Indicator */}
        <div className="mb-6">
          <div className="bg-[#EF7F1B]/10 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              <UserCheck size={16} className="inline mr-2" />
              Logged in as:{" "}
              <span className="font-semibold capitalize">
                {userRole.replace("_", " ")}
              </span>
              {!roleBasedFeatures.canViewAll &&
                " (Limited to assigned regions/modules)"}
            </p>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Sales Orders"
            value={dashboardData.sales.totalOrders.toLocaleString()}
            icon={ShoppingCart}
            trend={12.5}
            color="blue"
          />
          <StatCard
            title="Sales Value"
            value={formatCurrency(dashboardData.sales.totalValue)}
            icon={DollarSign}
            trend={8.3}
            color="green"
          />
          <StatCard
            title="Active Dealers"
            value={dashboardData.dealers.activeDealers.toLocaleString()}
            icon={Users}
            trend={-2.1}
            color="purple"
          />
          <StatCard
            title="Outstanding Amount"
            value={formatCurrency(dashboardData.dealers.outstandingAmount)}
            icon={AlertTriangle}
            trend={-15.4}
            color="orange"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Quick Actions
              </h2>
              <div className="space-y-3">
                {roleBasedFeatures.quickActions.map((action, index) => (
                  <QuickActionCard
                    key={index}
                    title={action.title}
                    description={action.description}
                    icon={action.icon}
                    onClick={() => console.log(`Navigating to ${action.title}`)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Sales Overview
                </h2>
                <div className="flex space-x-2">
                  <button className="text-sm px-3 py-1 bg-[#EF7F1B]/10 text-blue-700 rounded-lg">
                    Monthly
                  </button>
                  <button className="text-sm px-3 py-1 text-gray-600 hover:bg-gray-100 rounded-lg">
                    Weekly
                  </button>
                </div>
              </div>
              <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <BarChart3 size={48} className="text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">Sales Chart Placeholder</p>
                  <p className="text-sm text-gray-400">
                    Integration with Recharts/Chart.js
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Activities */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Recent Activities
            </h2>
            <div className="space-y-4">
              {recentActivities.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  <div className="bg-[#EF7F1B]/10 p-2 rounded-full flex-shrink-0">
                    <Activity size={14} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">{activity.message}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {activity.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <button className="w-full mt-4 text-sm text-blue-600 hover:text-blue-700 font-medium">
              View All Activities
            </button>
          </div>

          {/* Key Alerts */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Alerts & Notifications
            </h2>
            <div className="space-y-4">
              <div className="flex items-center space-x-3 p-3 bg-red-50 rounded-lg border border-red-200">
                <AlertTriangle size={20} className="text-red-600" />
                <div>
                  <p className="text-sm font-medium text-red-900">
                    Stock Alert
                  </p>
                  <p className="text-xs text-red-700">
                    {dashboardData.inventory.outOfStock} items out of stock
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3 p-3 bg-orange-50 rounded-lg border border-orange-200">
                <Clock size={20} className="text-orange-600" />
                <div>
                  <p className="text-sm font-medium text-orange-900">
                    Payment Overdue
                  </p>
                  <p className="text-xs text-orange-700">
                    {dashboardData.finance.overduePayments} payments pending
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg border border-green-200">
                <CheckCircle size={20} className="text-green-600" />
                <div>
                  <p className="text-sm font-medium text-green-900">
                    Orders Delivered
                  </p>
                  <p className="text-xs text-green-700">
                    145 orders delivered today
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Module Access Summary */}
        {userRole === "sub_admin" && (
          <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h3 className="font-medium text-yellow-900 mb-2">
              Sub-Admin Access Summary
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="font-medium">Assigned Regions:</span>
                <p className="text-yellow-800">North Zone, Central Zone</p>
              </div>
              <div>
                <span className="font-medium">Dealer Access:</span>
                <p className="text-yellow-800">156 assigned dealers</p>
              </div>
              <div>
                <span className="font-medium">Sales Executives:</span>
                <p className="text-yellow-800">12 executives monitored</p>
              </div>
              <div>
                <span className="font-medium">Module Access:</span>
                <p className="text-yellow-800">Sales, Collection, Reports</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CRMDashboard;
