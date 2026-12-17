import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import {
  Home,
  Users,
  Package,
  Tag,
  ShoppingCart,
  Truck,
  DollarSign,
  Warehouse,
  FileText,
  Calculator,
  UserCheck,
  Settings,
  BarChart3,
  AlertTriangle,
  Clock,
  Building2,
  TrendingUp,
  ChevronDown,
  ChevronRight,
  LogOut,
  Bell,
  MapPin,
  Calendar,
  CreditCard,
  Receipt,
  ReceiptIndianRupee,
  Archive,
  PieChart,
  Target,
  Briefcase,
  CheckCircle,
  PackageCheck,
  FileTextIcon,
  Percent,
  BarChart,
  ShoppingCartIcon,
  AlarmClock,
  ClipboardList,
  CreditCardIcon,
  CalendarClock,
  MapPinCheck,
  UserCog,
  RefreshCw,
  FileCheck,
  BriefcaseBusiness,
  Clock1,
  Users2,
  LucideFileText,
  CheckCircle2,
  List,
  Wallet,
  LineChart,
  Download,
  Activity,
  BarChart2,
  BarChart3Icon,
  TrendingDown,
  AlertTriangleIcon,
  LineChartIcon,
  Package2,
  Building2Icon,
  Package2Icon,
  FolderSync,
  TruckElectric,
  ShieldOff,
  Gift,
  NotebookIcon,
  MessageCircle,
  History,
  Shield,
  BookOpen,
  BookMarked,
  Smartphone,
  Fingerprint,
  Award,
  Search,
  X,
} from "lucide-react";

const CRMSidebar = () => {
  const { user, logout, hasPermission } = useAuth();
  const [expandedSections, setExpandedSections] = useState({});
  const [activeItem, setActiveItem] = useState("dashboard");
  const [menuSearch, setMenuSearch] = useState("");
  const searchInputRef = React.useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const focusSearch = () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    window.addEventListener("crm:focus-sidebar-search", focusSearch);
    return () => window.removeEventListener("crm:focus-sidebar-search", focusSearch);
  }, []);

  // Update active item and auto-expand parent sections based on current route
  useEffect(() => {
    const path = location.pathname;
    const findActiveRoute = (sections, parents = []) => {
      for (const section of sections) {
        if (section.path === path) {
          return { activeId: section.id, parents };
        }
        if (section.hasSubmenu && section.items) {
          const nested = findActiveRoute(section.items, [...parents, section.id]);
          if (nested) return nested;
        }
      }
      return null;
    };

    const menuConfig = getMenuConfig();
    const matched = findActiveRoute(menuConfig.sections);
    if (matched) {
      setActiveItem(matched.activeId);
      if (matched.parents.length > 0) {
        setExpandedSections((prev) => {
          const next = { ...prev };
          matched.parents.forEach((id) => {
            next[id] = true;
          });
          return next;
        });
      }
      return;
    }

    // Fallback to section-based detection
    let fallbackId = "dashboard";
    if (path.includes("/masters")) fallbackId = "masters";
    else if (path.includes("/sales")) fallbackId = "sales";
    else if (path.includes("/purchase")) fallbackId = "purchase";
    else if (path.includes("/inventory")) fallbackId = "inventory";
    else if (path.includes("/finance")) fallbackId = "finance";
    else if (path.includes("/dealers")) fallbackId = "dealers";
    else if (path.includes("/system")) fallbackId = "system";

    setActiveItem(fallbackId);
    if (fallbackId !== "dashboard") {
      setExpandedSections((prev) => ({ ...prev, [fallbackId]: true }));
    }
  }, [location.pathname, user?.role]);

  // Check if user has any permission in a module
  const hasModuleAccess = (modulePermissions) => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return modulePermissions.some(permission => hasPermission(permission));
  };

  // Filter menu items based on permissions
  const filterMenuItems = (items) => {
    if (!user) return [];
    
    return items.filter(item => {
      // If item has submenu, filter its children
      if (item.hasSubmenu && item.items) {
        const filteredSubItems = filterMenuItems(item.items);
        return filteredSubItems.length > 0; // Only show if there are accessible children
      }
      
      // For leaf nodes, check specific permission
      if (item.permission) {
        return hasPermission(item.permission);
      }
      
      // For items without specific permission, check module access
      if (item.modulePermissions) {
        return hasModuleAccess(item.modulePermissions);
      }
      
      // Default to showing if no permission specified (like dashboard)
      return true;
    });
  };

  // Role-based menu configuration with permissions
  const getMenuConfig = () => {
    const baseConfig = {
      dashboard: {
        id: "dashboard",
        title: "Dashboard",
        icon: Home,
        path: "/dashboard",
        permission: "dashboard.view",
      },
      system: {
        id: "system",
        title: "System Management",
        icon: Settings,
        hasSubmenu: true,
        permission: "system.management",
        items: [
          {
            id: "user-management",
            title: "User Management",
            icon: Users,
            path: "/system/users",
            permission: "user.management",
          },
        ],
      },
      masters: {
        id: "masters",
        title: "Master Management",
        icon: Package,
        hasSubmenu: true,
        modulePermissions: ["master.management", "product.master", "dealer.master", "supplier.master"],
        items: [
          {
            id: "product-master",
            title: "Product Master",
            icon: Package,
            path: "/masters/products",
            permission: "product.master",
          },
          {
            id: "price-list",
            title: "Price List",
            icon: Tag,
            path: "/masters/price-list",
            permission: "product.master",
          },
          {
            id: "dealer-product-pricing",
            title: "Dealer Product Pricing",
            icon: DollarSign,
            path: "/masters/dealer-product-pricing",
            permission: "product.master",
          },
          {
            id: "category-master",
            title: "Category Setup",
            icon: Archive,
            path: "/masters/categories",
            permission: "category.setup",
          },
         
          {
            id: "dealer-type",
            title: "Dealer Type",
            icon: Users,
            path: "/masters/dealer-type",
            permission: "dealer.type",
          },
          {
            id: "dealer-category",
            title: "Dealer Category",
            icon: Users,
            path: "/masters/dealer-category",
            permission: "dealer.category",
          },
          {
            id: "expense-category",
            title: "Expense Category",
            icon: Users,
            path: "/masters/expense-category",
            permission: "expense.category",
          },
          {
            id: "region-master",
            title: "Region Master",
            icon: MapPinCheck,
            path: "/masters/regions",
            permission: "region.master",
          },
          {
            id: "route-master",
            title: "Route Master",
            icon: MapPinCheck,
            path: "/masters/routes",
            permission: "route.master",
          },
             {
            id: "warehouse-Master",
            title: "Warehouse Master",
            path: "/masters/warehouse-master",
            icon: FolderSync,
            permission: "warehouseMaster",
          },
           {
            id: "dealer-master",
            title: "Dealer Master",
            icon: Users,
            path: "/masters/dealers",
            permission: "dealer.master",
          },
          {
            id: "supplier-master",
            title: "Supplier Master",
            icon: Building2,
            path: "/masters/suppliers",
            permission: "supplier.master",
          },
          {
            id: "service-charge-master",
            title: "Service Charge Master",
            icon: FileText,
            path: "/master-management/service-charge",
            permission: "service.charge.master",
          },
       
        ],
      },
      salesPurchase: {
        id: "sales-purchase",
        title: "Sales & Purchase Management",
        icon: ShoppingCartIcon,
        hasSubmenu: true,
        modulePermissions: ["sales.purchase.management", "sales.order.dashboard", "dealer.specific.discounts"],
        items: [
          {
            id: "sales-order-dashboard",
            title: "Sales Order Dashboard",
            icon: BarChart,
            path: "/sales-purchase/sales-order-dashboard",
            permission: "sales.order.dashboard",
          },
          {
            id: "dealer-discounts",
            title: "Dealer-Specific Discounts",
            icon: Percent,
            path: "/sales-purchase/dealer-discounts",
            permission: "dealer.specific.discounts",
          },
          {
            id: "purchasing-points",
            title: "Purchase Schemes & Turnover",
            icon: Gift,
            path: "/sales-purchase/purchasing-points",
            permission: "purchasing.points",
          },
          {
            id: "schemes-rewards",
            title: "Schemes & Rewards",
            icon: Award,
            path: "/sales-purchase/schemes-rewards",
            permission: "schemes.view",
          },
          {
            id: "po-management",
            title: "PO Management",
            icon: FileTextIcon,
            path: "/sales-purchase/po-management",
            permission: "po.management",
          },
          {
            id: "grn-entry",
            title: "GRN Entry",
            icon: PackageCheck,
            path: "/sales-purchase/grn-entry",
            permission: "grn.entry",
          },
          {
            id: "invoicing-dispatch",
            title: "Dealer Invoice",
            icon: Truck,
            path: "/sales-purchase/invoicing-dispatch",
            modulePermissions: [
              "invoice",
              "invoices.view",
              "invoices.create",
              "invoices.update",
              "invoices.approve",
              "invoices.delete",
              "invoices.cancel",
            ],
          },
          {
            id: "supplier-invoice",
            title: "Supplier Invoice",
            icon: Truck,
            path: "/sales-purchase/supplier-invoice",
            permission: "invoice",
          },
          {
            id: "supplier-payments",
            title: "Supplier Payments",
            icon: CreditCard,
            path: "/sales-purchase/supplier-payments",
            permission: "payment",
          },
          {
            id: "dealer-payments",
            title: "Dealer Payments",
            icon: CreditCard,
            path: "/sales-purchase/dealer-payments",
            permission: "payment",
          },
          {
            id: "debit-note",
            title: "Debit Note",
            icon: Users,
            path: "/sales-purchase/debit-note",
            permission: "debit.note",
          },
          {
            id: "credit-note",
            title: "Credit Note",
            icon: Users,
            path: "/sales-purchase/credit-note",
            permission: "credit.note",
          },
        ],
      },
      support: {
        id: "support",
        title: "Support & Chat",
        icon: MessageCircle,
        hasSubmenu: false,
        path: "/support/chat",
        permission: "support.chat",
      },
      dealerApp: {
        id: "dealer-app",
        title: "Dealer App",
        icon: Smartphone,
        hasSubmenu: true,
        modulePermissions: ["support.chat", "dealer.order.requests", "se.attendance.view"],
        items: [
          {
            id: "dealer-support-chat",
            title: "Support & Chat",
            icon: MessageCircle,
            path: "/support/chat",
            permission: "support.chat",
          },
          {
            id: "dealer-order-requests",
            title: "Dealer Order Requests",
            icon: ClipboardList,
            path: "/dealer-app/order-requests",
            permission: "dealer.order.requests",
          },
        ],
      },
      inventory: {
        id: "inventory-Warehouse-Control",
        title: "Inventory & Warehouse Control",
        icon: Warehouse,
        hasSubmenu: true,
        modulePermissions: ["inventory.management", "stock", "stock.transfer"],
        items: [
          {
            id: "stock",
            title: "Stock",
            path: "/inventory/stock",
            icon: FolderSync,
            permission: "stock",
          },
          {
            id: "stock-transfer",
            title: "Stock Transfer",
            path: "/inventory/stock-transfer",
            icon: FolderSync,
            permission: "stock.transfer",
          },
          
        ],
      },
      hrms: {
        id: "hrms-admin",
        title: "HRMS Administration",
        icon: UserCog,
        hasSubmenu: true,
        modulePermissions: ["hrms.management", "employee.registration", "attendance.master"],
        items: [
          {
            id: "employee-registration",
            title: "Employee Registration",
            path: "/hrms-admin/employee-registration",
            icon: ClipboardList,
            permission: "employee.registration",
          },
          {
            id: "geo-attendance",
            title: "Geo Attendance Monitoring",
            path: "/hrms-admin/geo-attendance",
            icon: MapPinCheck,
            permission: "geo.attendance.monitoring",
          },
          {
            id: "attendance-master",
            title: "Attendance Master",
            path: "/hrms-admin/attendance-master",
            icon: MapPinCheck,
            permission: "attendance.master",
          },
          {
            id: "absent-review",
            title: "Absent Review",
            path: "/hrms-admin/absent-review",
            icon: AlarmClock,
            permission: "attendance.master",
          },
          {
            id: "biometric-punches",
            title: "Biometric Punches",
            path: "/hrms-admin/biometric-punches",
            icon: Fingerprint,
            permission: "attendance.master",
          },
          {
            id: "hrms-settings",
            title: "HRMS Settings",
            path: "/hrms-admin/settings",
            icon: Settings,
            permission: "attendance.master",
          },
          {
            id: "leave-policy",
            title: "Leave Policy",
            path: "/hrms-admin/leave-policy",
            icon: CalendarClock,
            permission: "attendance.master",
          },
          {
            id: "leave-balances",
            title: "Leave Balances",
            path: "/hrms-admin/leave-balances",
            icon: Wallet,
            permission: "attendance.master",
          },
          {
            id: "loans-advances",
            title: "Loans & Advances",
            path: "/hrms-admin/loans-advances",
            icon: CreditCardIcon,
            permission: "attendance.master",
          },
          {
            id: "working-time",
            title: "Working Time Report",
            path: "/hrms-admin/working-time",
            icon: Clock,
            permission: "attendance.master",
          },
          {
            id: "holiday-calendar",
            title: "Holiday Calendar",
            path: "/hrms-admin/holiday-calendar",
            icon: Calendar,
            permission: "attendance.master",
          },
          {
            id: "generate-salary-slip",
            title: "Generate Salary Slip",
            path: "/hrms-admin/generate-salary-slip",
            icon: ReceiptIndianRupee,
            permission: "generate.salary.slip",
          },
        ],
      },
      finance: {
        id: "finance-accounts",
        title: "Finance & Accounts",
        icon: LucideFileText,
        hasSubmenu: true,
        modulePermissions: ["finance.management", "dealer.ledger", "supplier.ledger"],
        items: [
          {
            id: "bank-account-master",
            title: "Bank Account Master",
            path: "/finance-accounts/bank-account-master",
            icon: Building2,
            permission: "finance.management",
          },
          {
            id: "voucher-entry",
            title: "Voucher Entry",
            path: "/finance-accounts/voucher-entry",
            icon: Receipt,
            permission: "finance.management",
          },
          {
            id: "account-master",
            title: "Account Master",
            path: "/finance-accounts/account-master",
            icon: BookMarked,
            permission: "finance.management",
          },
          {
            id: "payment-allocation",
            title: "Payment Allocation",
            path: "/finance-accounts/payment-allocation",
            icon: CreditCard,
            permission: "finance.management",
          },
          {
            id: "cash-bank-book",
            title: "Cash/Bank Book",
            path: "/finance-accounts/cash-bank-book",
            icon: Wallet,
            permission: "finance.management",
          },
          {
            id: "cash-voucher-audit",
            title: "Cash Voucher Audit",
            path: "/finance-accounts/cash-voucher-audit",
            icon: Shield,
            permission: "super.admin",
          },
          {
            id: "dealer-ledger",
            title: "Dealer Ledger",
            path: "/finance-accounts/dealer-ledger",
            icon: Users2,
            permission: "dealer.ledger",
          },
          {
            id: "supplier-ledger",
            title: "Supplier Ledger",
            path: "/finance-accounts/supplier-ledger",
            icon: BriefcaseBusiness,
            permission: "supplier.ledger",
          },
          {
            id: "cheque-management",
            title: "Cheque Management",
            path: "/finance-accounts/cheque-management",
            icon: FileCheck,
            permission: "cheque.management",
          },
          {
            id: "auto-reconciliation",
            title: "Auto Reconciliation",
            path: "/finance-accounts/auto-reconciliation",
            icon: RefreshCw,
            permission: "auto.reconciliation",
          },
        ],
      },
      reports: {
        id: "reports-logs",
        title: "Reports & Logs",
        icon: BarChart2,
        hasSubmenu: true,
        modulePermissions: ["reports.management", "bill.wise.profit", "activity.logs"],
        items: [
          {
            id: "profit-analysis",
            title: "Profit Analysis",
            icon: PieChart,
            hasSubmenu: true,
            modulePermissions: ["bill.wise.profit", "category.product.gross.margin"],
            items: [
              {
                id: "bill-wise-profit",
                title: "Bill-wise Profit",
                path: "/reports-logs/profit-analysis/bill-wise-profit",
                icon: FileText,
                permission: "bill.wise.profit",
              },
              {
                id: "category-product-margin",
                title: "Category & Product Gross Margin",
                path: "/reports-logs/profit-analysis/category-product-margin",
                icon: BarChart3Icon,
                permission: "category.product.gross.margin",
              },
              {
                id: "deviation-report",
                title: "Deviation Report",
                path: "/reports-logs/profit-analysis/sale-vs-purchase-deviation",
                icon: TrendingDown,
                permission: "sale.vs.purchase.price.deviation",
              },
            ],
          },
          {
            id: "activity-logs",
            title: "Activity Logs",
            path: "/reports-logs/activity-logs",
            icon: Activity,
            permission: "activity.logs",
          },
          {
            id: "download-logs",
            title: "Download Logs",
            path: "/reports-logs/download-logs",
            icon: Download,
            permission: "download.logs",
          },
          {
            id: "dealer-performance",
            title: "Dealer Performance",
            path: "/reports-logs/dealer-performance",
            icon: LineChart,
            permission: "dealer.performance",
          },
          {
            id: "day-book",
            title: "Day Book",
            path: "/reports-logs/day-book",
            icon: BookOpen,
            permission: "balance.sheet",
          },
          {
            id: "ratio-analysis",
            title: "Ratio Analysis",
            path: "/reports-logs/ratio-analysis",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "funds-flow",
            title: "Funds Flow",
            path: "/reports-logs/funds-flow",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "balance-sheet",
            title: "Balance Sheet",
            path: "/reports-logs/balance-sheet",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "trial-balance",
            title: "Trial Balance",
            path: "/reports-logs/trial-balance",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "profit-loss",
            title: "Profit & Loss",
            path: "/reports-logs/profit-loss",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "general-ledger",
            title: "General Ledger",
            path: "/reports-logs/general-ledger",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "gst-reports",
            title: "GST Reports",
            path: "/reports-logs/gst-reports",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "aging-report",
            title: "Aging Report (AR/AP)",
            path: "/reports-logs/aging-report",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "fixed-assets",
            title: "Fixed Assets",
            path: "/reports-logs/fixed-assets",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "tds",
            title: "TDS Management",
            path: "/reports-logs/tds",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "books-health",
            title: "Books Health Check",
            path: "/reports-logs/books-health",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "year-end",
            title: "Year-End Checklist",
            path: "/reports-logs/year-end",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "bank-reconciliation",
            title: "Bank Reconciliation",
            path: "/reports-logs/bank-reconciliation",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "cash-flow",
            title: "Cash Flow Statement",
            path: "/reports-logs/cash-flow",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "gstr2b-reconciliation",
            title: "GSTR-2B Reconciliation",
            path: "/reports-logs/gstr2b-reconciliation",
            icon: FileText,
            permission: "balance.sheet",
          },
          {
            id: "audit-trail",
            title: "Audit Trail",
            path: "/reports-logs/audit-trail",
            icon: FileText,
            permission: "balance.sheet",
          },
        ],
      },
      expense: {
        id: "expense-management",
        title: "Expense Management",
        icon: Wallet,
        hasSubmenu: true,
        modulePermissions: ["expense.management", "expense.head.master"],
        items: [
          {
            id: "expense-head-master",
            title: "Expense Head Master",
            path: "/expense-management/expense-head-master",
            icon: List,
            permission: "expense.head.master",
          },
        ],
      },
      salesExecutive: {
        id: "sales-executive-app",
        title: "Sales Executive App",
        icon: Users2,
        hasSubmenu: true,
        modulePermissions: ["sales.executive.app"],
        items: [
          {
            id: "se-attendance",
            title: "Attendance Viewer",
            path: "/se-app/attendance",
            icon: CheckCircle2,
            permission: "se.attendance.view",
          },
          {
            id: "se-dealer-visits",
            title: "Dealer Visits",
            path: "/se-app/dealer-visits",
            icon: MapPinCheck,
            permission: "se.attendance.view",
          },
          {
            id: "se-dealer-assignment",
            title: "Dealer Assignment",
            path: "/se-app/dealer-assignment",
            icon: Users2,
            permission: "se.attendance.view",
          },
          {
            id: "se-route-plan",
            title: "Route Plan Management",
            path: "/se-app/route-plan",
            icon: MapPin,
            permission: "se.route.plan",
          },
          {
            id: "se-dealer-insights",
            title: "Dealer Insights",
            path: "/se-app/dealer-insights",
            icon: TrendingUp,
            permission: "se.dealer.insights",
          },
          {
            id: "se-product-recommendations",
            title: "Product Recommendations",
            path: "/se-app/product-recommendations",
            icon: TrendingUp,
            permission: "se.product.recommendations",
          },
          {
            id: "se-collections",
            title: "Collections",
            path: "/se-app/collections",
            icon: Wallet,
            permission: "se.collections.view",
          },
          {
            id: "se-targets",
            title: "Target Management",
            path: "/se-app/targets",
            icon: Target,
            permission: "se.targets.view",
          },
          {
            id: "se-order-requests",
            title: "SE Order Requests",
            path: "/se-app/order-requests",
            icon: ClipboardList,
            permission: "sales.executive.app",
          },
          {
            id: "se-expenses",
            title: "Expense Claims",
            path: "/se-app/expenses",
            icon: Receipt,
            permission: "sales.executive.app",
          },
          {
            id: "se-live-tracking",
            title: "SE Live Tracking",
            path: "/se-app/live-tracking",
            icon: MapPin,
            permission: "sales.executive.app",
          },
          {
            id: "se-daily-report",
            title: "Daily Performance",
            path: "/se-app/daily-report",
            icon: BarChart3,
            permission: "sales.executive.app",
          },
          {
            id: "se-post-checkout-activity",
            title: "Post-Checkout Activity",
            path: "/se-app/post-checkout-activity",
            icon: Activity,
            permission: "sales.executive.app",
          },
        ],
      },
      deliveryExecutive: {
        id: "delivery-executive-app",
        title: "Delivery Executive App",
        icon: Users2,
        hasSubmenu: true,
        modulePermissions: ["delivery.executive.app"],
        items: [
          {
            id: "de-assignment",
            title: "Delivery Assignment",
            path: "/de-app/assignment",
            icon: CheckCircle2,
            permission: "de.assignment.manage",
          },
          {
            id: "de-monitoring",
            title: "Delivery Monitoring",
            path: "/de-app/monitoring",
            icon: Activity,
            permission: "de.monitoring.view",
          },
          {
            id: "de-my-deliveries",
            title: "My Deliveries",
            path: "/de-app/my-deliveries",
            icon: Truck,
            permission: "de.deliveries.view",
          },
          {
            id: "de-live-tracking",
            title: "Live Tracking",
            path: "/de-app/live-tracking",
            icon: MapPin,
            permission: "de.tracking.view",
          },
          {
            id: "de-route-plan",
            title: "Route Plan",
            path: "/de-app/route-plan",
            icon: MapPinCheck,
            permission: "de.route.view",
          },
          {
            id: "de-collections",
            title: "Collections",
            path: "/de-app/collections",
            icon: ReceiptIndianRupee,
            permission: "de.collections.view",
          },
          {
            id: "de-delivery-history",
            title: "Delivery History",
            path: "/de-app/delivery-history",
            icon: History,
            permission: "de.history.view",
          },
        ],
      },
    };

    const roleConfigs = {
      super_admin: {
        sections: [
          baseConfig.dashboard,
          baseConfig.system,
          baseConfig.masters,
          baseConfig.salesPurchase,
          baseConfig.inventory,
          baseConfig.hrms,
          baseConfig.finance,
          baseConfig.reports,
          baseConfig.expense,
          baseConfig.dealerApp,
          baseConfig.salesExecutive,
          baseConfig.deliveryExecutive,
        ],
      },
      admin: {
        sections: [
          baseConfig.dashboard,
          baseConfig.system,
          baseConfig.masters,
          baseConfig.salesPurchase,
          baseConfig.inventory,
          baseConfig.hrms,
          baseConfig.finance,
          baseConfig.reports,
          baseConfig.expense,
          baseConfig.dealerApp,
          baseConfig.salesExecutive,
        ],
      },
      sub_admin: {
        sections: [
          baseConfig.dashboard,
          baseConfig.system,
          baseConfig.masters,
          baseConfig.salesPurchase,
          baseConfig.inventory,
          baseConfig.hrms,
          baseConfig.finance,
          baseConfig.reports,
          baseConfig.expense,
          baseConfig.dealerApp,
          baseConfig.salesExecutive,
          baseConfig.deliveryExecutive,
        ],
      },
      purchase_manager: {
        sections: [
          baseConfig.dashboard,
          baseConfig.salesPurchase,
          baseConfig.inventory,
        ],
      },
      hr_manager: {
        sections: [
          baseConfig.dashboard,
          baseConfig.hrms,
        ],
      },
      sales_manager: {
        sections: [
          baseConfig.dashboard,
          baseConfig.masters,
          baseConfig.salesPurchase,
          baseConfig.finance,
        ],
      },
      finance_manager: {
        sections: [
          baseConfig.dashboard,
          baseConfig.finance,
          baseConfig.reports,
        ],
      },
    };

    const config = roleConfigs[user?.role] || roleConfigs.admin;
    
    // Filter sections based on permissions
    const filteredSections = config.sections.filter(section => {
      if (section.permission) {
        return hasPermission(section.permission);
      }
      if (section.modulePermissions) {
        return hasModuleAccess(section.modulePermissions);
      }
      return true; // Always show dashboard
    }).map(section => {
      // Filter items within each section
      if (section.hasSubmenu && section.items) {
        return {
          ...section,
          items: filterMenuItems(section.items)
        };
      }
      return section;
    }).filter(section => {
      // Remove sections that have no items after filtering
      if (section.hasSubmenu) {
        return section.items && section.items.length > 0;
      }
      return true;
    });

    return { sections: filteredSections };
  };

  const toggleSection = (sectionId) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const handleItemClick = (itemId, path) => {
    setActiveItem(itemId);
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const hasActiveDescendant = (item) => {
    if (!item?.items) return false;
    return item.items.some(
      (child) => child.id === activeItem || hasActiveDescendant(child)
    );
  };

  const matchesSearch = (item, query) => {
    if (!query) return true;
    const q = query.toLowerCase();
    if (item.title?.toLowerCase().includes(q)) return true;
    if (item.items) {
      return item.items.some((child) => matchesSearch(child, q));
    }
    return false;
  };

  const MenuItem = ({ item, level = 0 }) => {
    const searchQ = menuSearch.trim();
    if (searchQ && !matchesSearch(item, searchQ)) {
      return null;
    }

    const isActive = activeItem === item.id;
    const hasChildActive = !isActive && hasActiveDescendant(item);
    const isExpanded = searchQ ? true : expandedSections[item.id];
    const Icon = item.icon;

    // Check if this item should be visible based on permissions
    const shouldShow = () => {
      if (item.permission) {
        return hasPermission(item.permission);
      }
      if (item.modulePermissions) {
        return hasModuleAccess(item.modulePermissions);
      }
      return true;
    };

    if (!shouldShow()) {
      return null;
    }

    return (
      <div>
        <div
          className={`
            flex items-center justify-between px-3 py-2 mx-2 rounded-lg cursor-pointer transition-all duration-200
            ${
              isActive
                ? "bg-[#EF7F1B]/10 text-[#EF7F1B] border-r-2 border-[#EF7F1B]"
                : hasChildActive
                  ? "bg-[#EF7F1B]/5 text-[#EF7F1B]"
                  : "text-gray-700 hover:bg-gray-100"
            }
            ${level > 0 ? "ml-4" : ""}
          `}
          onClick={() => {
            if (item.hasSubmenu) {
              toggleSection(item.id);
            } else if (item.path) {
              handleItemClick(item.id, item.path);
            }
          }}
        >
          <div className="flex items-center space-x-3">
            {Icon && (
              <Icon
                size={18}
                className={isActive || hasChildActive ? "text-[#EF7F1B]" : "text-gray-500"}
              />
            )}
            <span className="text-sm font-medium">{item.title}</span>
          </div>
          {item.hasSubmenu && (
            <div className="transition-transform duration-200">
              {isExpanded ? (
                <ChevronDown size={16} className="text-gray-400" />
              ) : (
                <ChevronRight size={16} className="text-gray-400" />
              )}
            </div>
          )}
        </div>

        {item.hasSubmenu && isExpanded && (
          <div className="mt-1 mb-2">
            {item.items && item.items.map((subItem) => (
              <MenuItem key={subItem.id} item={subItem} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  const currentMenu = getMenuConfig();

  return (
    <div className="flex flex-col w-64 h-screen bg-white border-r border-gray-200">
      {/* User Info */}
      <div className="p-3 border-b border-gray-200 bg-[#EF7F1B]/10">
        <div className="flex items-center space-x-3">
          <div className="bg-[#EF7F1B]/10 p-2 rounded-full">
            <UserCheck size={16} className="text-[#EF7F1B]" />
          </div>

          <div>
            <p className="text-sm font-medium text-gray-900">{user?.name}</p>
            <p className="text-xs text-[#EF7F1B] capitalize">
              {user?.role?.replace("_", " ")}
            </p>
          </div>
        </div>

        {/* Sub Admin Territory Info */}
        {user?.role === "sub_admin" && user?.assignedRegions?.length > 0 && (
          <div className="mt-2 text-xs text-gray-600">
            <span className="font-medium">Regions:</span>{" "}
            {user.assignedRegions.join(", ")}
          </div>
        )}
      </div>

      {/* Quick Menu Search */}
      <div className="px-3 pt-3 pb-2 border-b border-gray-100">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            id="crm-sidebar-search"
            ref={searchInputRef}
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setMenuSearch("");
                e.currentTarget.blur();
                return;
              }
              if (e.key === "Enter" && menuSearch.trim()) {
                e.preventDefault();
                const q = menuSearch.trim().toLowerCase();
                const findFirstLeaf = (items) => {
                  for (const it of items) {
                    if (it.permission && !hasPermission(it.permission)) continue;
                    if (it.modulePermissions && !hasModuleAccess(it.modulePermissions)) continue;
                    if (it.path && it.title?.toLowerCase().includes(q)) return it;
                    if (it.items) {
                      const nested = findFirstLeaf(it.items);
                      if (nested) return nested;
                    }
                  }
                  return null;
                };
                const target = findFirstLeaf(currentMenu.sections);
                if (target?.path) {
                  handleItemClick(target.id, target.path);
                  setMenuSearch("");
                  e.currentTarget.blur();
                }
              }
            }}
            placeholder="Search menu... (Alt+G)"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#EF7F1B] focus:border-[#EF7F1B]"
          />
          {menuSearch && (
            <button
              type="button"
              onClick={() => setMenuSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label="Clear menu search"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Menu */}
      <div className="flex-1 py-2 overflow-y-auto">
        <nav className="space-y-1">
          {currentMenu.sections.map((section) => (
            <MenuItem key={section.id} item={section} />
          ))}
        </nav>
      </div>

      {/* Logout */}
      <div className="p-4 border-t border-gray-200">
        <button
          onClick={handleLogout}
          className="flex items-center w-full p-2 space-x-2 text-sm text-red-600 transition-colors rounded-lg hover:text-red-700 hover:bg-red-50"
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>
        {/* Hidden RRR - shows only on hover */}
        <div
          className="mt-2 text-center transition-opacity duration-300 opacity-0 hover:opacity-40"
          style={{
            fontSize: '10px',
            color: '#000',
            userSelect: 'none',
            letterSpacing: '3px',
            cursor: 'default',
            padding: '4px 0',
          }}
        >
          RRR
        </div>
      </div>
    </div>
  );
};

export default CRMSidebar;