import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./Context/AuthContext";
import IdleLogout from "./Components/IdleLogout";
import SessionExpiredModal from "./Components/SessionExpiredModal";
import NetworkStatusBanner from "./Components/NetworkStatusBanner";
import Layout from "./Components/Layout";
import Login from "./Components/Login";
import CompanySelection from "./Components/CompanySelection";
import PrivacyPolicy from "./Components/PrivacyPolicy";
import ProtectedRoute from "./Components/ProtectedRoute";
import { Unauthorized } from "./Components/Unauthorized";
import PurchaseManagerDashboard, {
  SuperAdminDashboard,
  AdminDashboard,
  SubAdminDashboard,
  HRManagerDashboard,
} from "./Components/Dashboard/RoleBasedDashboards.jsx";
import DealerDiscountManagement from "./Sales&Purchase/DealerDiscountManagement.jsx";
// import POManagementSystem from "./Sales&Purchase/POManagementSystem.jsx";
import GRNEntry from "./Sales&Purchase/GRNEntryModule.jsx";
import DealerInvoice from "./Sales&Purchase/DealerInvoice.jsx";
import SalesOrderDashboard from "./Sales&Purchase/SalesOrderDashboard.jsx";

import AttendancePage from "./HRMS/AttendancePage.jsx";
import ShiftPage from "./HRMS/ShiftPage.jsx";
import SalaryPage from "./HRMS/SalaryPage.jsx";
import DailyWagePage from "./HRMS/DailyWagePage.jsx";
import OvertimePage from "./HRMS/OvertimePage.jsx";
import ProductMaster from "./Components/MasterManagement/ProductMaster.jsx";
import PriceList from "./Components/MasterManagement/PriceList.jsx";
import CategoryMaster from "./Components/MasterManagement/CategoryMaster.jsx";
import PriceTierMaster from "./Components/MasterManagement/PriceTierMaster.jsx";
import DealerMaster from "./Components/MasterManagement/DealerMaster.jsx";
import SupplierMaster from "./Components/MasterManagement/SupplierMaster.jsx";
import EmployeeMaster from "./Components/MasterManagement/EmployeeMaster.jsx";
import ClaimSubmission from "./Components/SupplierIncentiveManagement/ClaimSubmission.jsx";
import PurchaseEntryWithAutoCalc from "./Components/SupplierIncentiveManagement/PurchaseEntryWithAutoCalc.jsx";
import ReconciliationTracker from "./Components/SupplierIncentiveManagement/ReconciliationTracker.jsx";
import SchemeAnalysis from "./Components/SupplierIncentiveManagement/SchemeAnalysis.jsx";
import SupplierSchemeEntry from "./Components/SupplierIncentiveManagement/SupplierSchemeEntry.jsx";
import ChequeManagement from "./Finance&Accounts/ChequeManagement.jsx";
import DealerLedger from "./Finance&Accounts/DealerLedger.jsx";
import CreditDays from "./Finance&Accounts/CreditDays.jsx";
import SupplierLedger from "./Finance&Accounts/SupplierLedger.jsx";
import Reconciliation from "./Finance&Accounts/Reconciliation.jsx";
import BankAccountMaster from "./Finance&Accounts/BankAccountMaster.jsx";
import VoucherEntry from "./Finance&Accounts/VoucherEntry.jsx";
import AccountMaster from "./Finance&Accounts/AccountMaster.jsx";
import PaymentAllocation from "./Finance&Accounts/PaymentAllocation.jsx";
import CashBankBook from "./Finance&Accounts/CashBankBook.jsx";
import CashVoucherAudit from "./Finance&Accounts/CashVoucherAudit.jsx";
import UserManagement from "./Components/UserManagement.jsx";
import WarehouseMaster from "./Components/MasterManagement/WarehouseMaster.jsx";
import StockTransfer from "./Components/Inventory&Warehouse/StockTransfer.jsx";
import RealTimeStockReport from "./Components/Inventory&Warehouse/RealTimeStockReport.jsx";
import DamagedExpiredGoods from "./Components/Inventory&Warehouse/DamagedExpiredGoods.jsx";
import { DeliveryAssignment, LiveTracking, RoutePlan, Collection, DeliveryHistory, MyDeliveries, DeliveryMonitoring } from "./DeliveryExecutiveApp/index.js";
import ExpenseHeadMaster from "./ExpenseManagement/ExpenseHeadMaster.jsx";
import EmployeeClaimApprovalFlow from "./ExpenseManagement/ClaimApproval.jsx";
import DocumentUploadVerificationTracker from "./ExpenseManagement/DocumentTracker.jsx";
import BillWiseProfitPanel from "./ExpensesReports/BillWiseProfit.jsx";
import ActivityLogs from "./ExpensesReports/ActivityLogs.jsx";
import DealerPerformance from "./ExpensesReports/DealerPerformance.jsx";
import DownloadLogs from "./ExpensesReports/DownloadLogs.jsx";
import MarginCategory from "./ExpensesReports/MarginCategory.jsx";
import PriceDeviationReport from "./ExpensesReports/PriceDeviationReport.jsx";
import BalanceSheet from "./ExpensesReports/BalanceSheetV2.jsx";
import AuditTrail from "./ExpensesReports/AuditTrail.jsx";
import TrialBalance from "./ExpensesReports/TrialBalance.jsx";
import DayBook from "./ExpensesReports/DayBook.jsx";
import RatioAnalysis from "./ExpensesReports/RatioAnalysis.jsx";
import FundsFlow from "./ExpensesReports/FundsFlow.jsx";
import ProfitLoss from "./ExpensesReports/ProfitLoss.jsx";
import GeneralLedger from "./ExpensesReports/GeneralLedger.jsx";
import GSTReports from "./ExpensesReports/GSTReports.jsx";
import AgingReport from "./ExpensesReports/AgingReport.jsx";
import FixedAssets from "./Components/MasterManagement/FixedAssets.jsx";
import TDSManagement from "./ExpensesReports/TDSManagement.jsx";
import BooksHealthCheck from "./ExpensesReports/BooksHealthCheck.jsx";
import YearEndChecklist from "./ExpensesReports/YearEndChecklist.jsx";
import BankReconciliation from "./ExpensesReports/BankReconciliation.jsx";
import CashFlow from "./ExpensesReports/CashFlow.jsx";
import GSTR2BReconciliation from "./ExpensesReports/GSTR2BReconciliation.jsx";
import PurchasingPoints from "./Sales&Purchase/PurchasingPoints.jsx";
import SchemeManagement from "./Sales&Purchase/SchemeManagement.jsx";
import PurchaseOrderManagement from "./Sales&Purchase/PurchaseOrderManagement.jsx";
import RegionManagement from "./Components/MasterManagement/RegionManagement.jsx";
import RouteMaster from "./Components/MasterManagement/RouteMaster.jsx";
import DealerTypeManagement from "./Components/MasterManagement/DealerTypeManagement.jsx";
import DealerCategoryManagement from "./Components/MasterManagement/DealerCategoryManagement.jsx";
import DealerProductPricing from "./Components/MasterManagement/DealerProductPricing.jsx";
import ServiceChargeMaster from "./Components/MasterManagement/ServiceChargeMaster.jsx";
import Stock from "./Components/Inventory&Warehouse/Stock.jsx";
import ExpenseCategory from "./Components/MasterManagement/ExpenseCategoryPage.jsx";
import GenerateSalarySlip from "./HRMS/GenerateSalarySlip.jsx";
import AttendanceMasterPage from "./HRMS/AttendanceMasterPage.jsx";
import AbsentReview from "./HRMS/AbsentReview.jsx";
import BiometricPunches from "./HRMS/BiometricPunches.jsx";
import HrmsSettings from "./HRMS/HrmsSettings.jsx";
import LeavePolicy from "./HRMS/LeavePolicy.jsx";
import LeaveBalances from "./HRMS/LeaveBalances.jsx";
import LoansAdvances from "./HRMS/LoansAdvances.jsx";
import WorkingTimeReport from "./HRMS/WorkingTimeReport.jsx";
import HolidayCalendar from "./HRMS/HolidayCalendar.jsx";
import EmployeeRegistrationForm from "./HRMS/EmployeeRegistrationForm.jsx";
import DebitNote from "./Sales&Purchase/DebitNote";
import CreditNotePage from "./Sales&Purchase/CreditNotePage.jsx";
import PermissionDebug from "./Components/PermissionDebug";
import SupplierInvoice from "./Sales&Purchase/SupplierInvoice.jsx";
import SupplierPaymentManagement from "./Sales&Purchase/SupplierPaymentManagement.jsx";
import DealerPayment from "./Sales&Purchase/DealerPayment.jsx";
import SupportChat from "./Support/SupportChat.jsx";
import AttendanceViewer from "./SalesExecutiveApp/AttendanceViewer.jsx";
import DealerVisitsViewer from "./SalesExecutiveApp/DealerVisitsViewer.jsx";
import SEDealerAssignment from "./SalesExecutiveApp/SEDealerAssignment.jsx";
import RoutePlanManagement from "./SalesExecutiveApp/RoutePlanManagement.jsx";
import DealerInsightsManagement from "./SalesExecutiveApp/DealerInsightsManagement.jsx";
import ProductRecommendations from "./SalesExecutiveApp/ProductRecommendations.jsx";
import CollectionViewer from "./SalesExecutiveApp/CollectionViewer.jsx";
import TargetManagement from "./SalesExecutiveApp/TargetManagement.jsx";
import SEOrderRequests from "./SalesExecutiveApp/SEOrderRequests.jsx";
import SEExpenseViewer from "./SalesExecutiveApp/SEExpenseViewer.jsx";
import SELiveTracking from "./SalesExecutiveApp/SELiveTracking.jsx";
import SEDailyReport from "./SalesExecutiveApp/SEDailyReport.jsx";
import SEPostCheckoutActivity from "./SalesExecutiveApp/SEPostCheckoutActivity.jsx";
import DealerOrderRequests from "./DealerApp/DealerOrderRequests.jsx";
import NotificationsPage from "./Components/NotificationsPage.jsx";

// Dashboard Router Component
const DashboardRouter = () => {
  const { user } = useAuth();

  if (!user) return null;

  switch (user.role) {
    case "super_admin":
      return <SuperAdminDashboard />;
    case "admin":
      return <AdminDashboard />;
    case "sub_admin":
      return <SubAdminDashboard />;
    case "hr_manager":
      return <HRManagerDashboard />;
    case "purchase_manager":
      return <PurchaseManagerDashboard />;
    default:
      return <Navigate to="/unauthorized" />;
  }
};

// Main App Component
const AppContent = () => {
  const { isAuthenticated, loading } = useAuth();

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div style={{ 
          width: '50px', 
          height: '50px', 
          border: '4px solid #f3f3f3',
          borderTop: '4px solid #EF7F1B',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p style={{ color: '#666', fontSize: '14px' }}>Loading...</p>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/" element={<CompanySelection />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/login/jain-impex" element={<Login />} />
        <Route path="/login/ridhi" element={<Login />} />
        <Route path="/login/shree-jain-impex" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requiredPermission="dashboard.view">
              <DashboardRouter />
            </ProtectedRoute>
          }
        />

        {/* System Management Routes - Requires system.management permission */}
        <Route
          path="/system/*"
          element={
            <ProtectedRoute requiredPermission="system.management">
              <SystemManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/system/users"
          element={
            <ProtectedRoute requiredPermission="user.management">
              <UserManagement />
            </ProtectedRoute>
          }
        />

        {/* Master Management Routes */}
        <Route
          path="/masters/products"
          element={
            <ProtectedRoute requiredPermission="product.master">
              <ProductMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/price-list"
          element={
            <ProtectedRoute requiredPermission="product.master">
              <PriceList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/dealer-product-pricing"
          element={
            <ProtectedRoute requiredPermission="product.master">
              <DealerProductPricing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/regions"
          element={
            <ProtectedRoute requiredPermission="region.master">
              <RegionManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/routes"
          element={
            <ProtectedRoute requiredPermission="route.master">
              <RouteMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/expense-category"
          element={
            <ProtectedRoute requiredPermission="expense.category">
              <ExpenseCategory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/dealer-category"
          element={
            <ProtectedRoute requiredPermission="dealer.category">
              <DealerCategoryManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/masters/dealer-type"
          element={
            <ProtectedRoute requiredPermission="dealer.type">
              <DealerTypeManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/categories"
          element={
            <ProtectedRoute requiredPermission="category.setup">
              <CategoryMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/price-tiers"
          element={
            <ProtectedRoute requiredPermission="product.master">
              <PriceTierMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/dealers"
          element={
            <ProtectedRoute requiredPermission="dealer.master">
              <DealerMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/suppliers"
          element={
            <ProtectedRoute requiredPermission="supplier.master">
              <SupplierMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/masters/employees"
          element={
            <ProtectedRoute requiredPermission="employee.registration">
              <EmployeeMaster />
            </ProtectedRoute>
          }
        />
         <Route
          path="/masters/warehouse-master"
          element={
            <ProtectedRoute requiredPermission="warehouseMaster">
              <WarehouseMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/master-management/service-charge"
          element={
            <ProtectedRoute requiredPermission="service.charge.master">
              <ServiceChargeMaster />
            </ProtectedRoute>
          }
        />

        {/* Sales & Purchase Routes */}
        <Route
          path="/sales-purchase/debit-note"
          element={
            <ProtectedRoute requiredPermission="debit.note">
              <DebitNote />
            </ProtectedRoute>
          }
        />

        <Route
          path="/sales-purchase/credit-note"
          element={
            <ProtectedRoute requiredPermission="credit.note">
              <CreditNotePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/sales-order-dashboard"
          element={
            <ProtectedRoute requiredPermission="sales.order.dashboard">
              <SalesOrderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/dealer-discounts"
          element={
            <ProtectedRoute requiredPermission="dealer.specific.discounts">
              <DealerDiscountManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/po-management"
          element={
            <ProtectedRoute requiredPermission="po.management">
              <PurchaseOrderManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/grn-entry"
          element={
            <ProtectedRoute requiredPermission="grn.entry">
              <GRNEntry />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/invoicing-dispatch"
          element={
            <ProtectedRoute requiredPermissions={[
              "invoice",
              "invoices.view",
              "invoices.create",
              "invoices.update",
              "invoices.approve",
              "invoices.delete",
              "invoices.cancel"
            ]}>
              <DealerInvoice />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/supplier-invoice"
          element={
            <ProtectedRoute requiredPermission="invoice">
              <SupplierInvoice />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/supplier-payments"
          element={
            <ProtectedRoute requiredPermission="payment">
              <SupplierPaymentManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/dealer-payments"
          element={
            <ProtectedRoute requiredPermission="payment">
              <DealerPayment />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/purchasing-points"
          element={
            <ProtectedRoute requiredPermission="purchasing.points">
              <PurchasingPoints />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/schemes-rewards"
          element={
            <ProtectedRoute requiredPermission="schemes.view">
              <SchemeManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales-purchase/debit-note"
          element={
            <ProtectedRoute requiredPermission="debit.note">
              <DebitNote />
            </ProtectedRoute>
          }
        />

        {/* Support & Chat Routes */}
        <Route
          path="/support/chat"
          element={
            <ProtectedRoute requiredPermission="support.chat">
              <SupportChat />
            </ProtectedRoute>
          }
        />

        {/* Warehouse & Inventory Routes */}
        <Route
          path="/inventory/*"
          element={
            <ProtectedRoute requiredPermission="stock">
              <WareHouseAndInventory />
            </ProtectedRoute>
          }
        />
       
        <Route
          path="/inventory/stock-transfer"
          element={
            <ProtectedRoute requiredPermission="stock.transfer">
              <StockTransfer />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/real-time-stock-report"
          element={
            <ProtectedRoute requiredPermission="stock">
              <RealTimeStockReport />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/damage-expired-adjustment"
          element={
            <ProtectedRoute requiredPermission="stock">
              <DamagedExpiredGoods />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/stock"
          element={
            <ProtectedRoute requiredPermission="stock">
              <Stock />
            </ProtectedRoute>
          }
        />

        {/* Finance & Accounts Routes */}
        <Route
          path="/finance-accounts/dealer-ledger"
          element={
            <ProtectedRoute requiredPermission="dealer.ledger">
              <DealerLedger />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/credit-days-monitoring"
          element={
            <ProtectedRoute requiredPermission="dealer.ledger">
              <CreditDays />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/supplier-ledger"
          element={
            <ProtectedRoute requiredPermission="supplier.ledger">
              <SupplierLedger />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/cheque-management"
          element={
            <ProtectedRoute requiredPermission="cheque.management">
              <ChequeManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/auto-reconciliation"
          element={
            <ProtectedRoute requiredPermission="auto.reconciliation">
              <Reconciliation />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/bank-account-master"
          element={
            <ProtectedRoute requiredPermission="finance.management">
              <BankAccountMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/voucher-entry"
          element={
            <ProtectedRoute requiredPermission="finance.management">
              <VoucherEntry />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/account-master"
          element={
            <ProtectedRoute requiredPermission="finance.management">
              <AccountMaster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/payment-allocation"
          element={
            <ProtectedRoute requiredPermission="finance.management">
              <PaymentAllocation />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/cash-bank-book"
          element={
            <ProtectedRoute requiredPermission="finance.management">
              <CashBankBook />
            </ProtectedRoute>
          }
        />
        <Route
          path="/finance-accounts/cash-voucher-audit"
          element={
            <ProtectedRoute requiredPermission="super.admin">
              <CashVoucherAudit />
            </ProtectedRoute>
          }
        />

        {/* HRMS Routes */}
        <Route
          path="/hrms-admin/attendance-master"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <AttendanceMasterPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/absent-review"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <AbsentReview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/geo-attendance"
          element={
            <ProtectedRoute requiredPermission="geo.attendance.monitoring">
              <AttendancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/shift-mapping"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <ShiftPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/salary-processing"
          element={
            <ProtectedRoute requiredPermission="generate.salary.slip">
              <SalaryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/employee-registration"
          element={
            <ProtectedRoute requiredPermission="employee.registration">
              <EmployeeRegistrationForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/overtime-calculation"
          element={
            <ProtectedRoute requiredPermission="generate.salary.slip">
              <OvertimePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/generate-salary-slip"
          element={
            <ProtectedRoute requiredPermission="generate.salary.slip">
              <GenerateSalarySlip />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hrms-admin/biometric-punches"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <BiometricPunches />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/settings"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <HrmsSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/leave-policy"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <LeavePolicy />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/leave-balances"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <LeaveBalances />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/loans-advances"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <LoansAdvances />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/working-time"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <WorkingTimeReport />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hrms-admin/holiday-calendar"
          element={
            <ProtectedRoute requiredPermission="attendance.master">
              <HolidayCalendar />
            </ProtectedRoute>
          }
        />

        {/* Supplier Management Routes */}
        <Route
          path="/supplier/scheme"
          element={
            <ProtectedRoute requiredPermission="supplier_management">
              <SchemeAnalysis />
            </ProtectedRoute>
          }
        />

        <Route
          path="/supplier/purchase-entry"
          element={
            <ProtectedRoute requiredPermission="supplier_management">
              <PurchaseEntryWithAutoCalc />
            </ProtectedRoute>
          }
        />
        <Route
          path="/supplier/analysis"
          element={
            <ProtectedRoute requiredPermission="supplier_management">
              <SupplierSchemeEntry />
            </ProtectedRoute>
          }
        />
        <Route
          path="/supplier/claim-submission"
          element={
            <ProtectedRoute requiredPermission="supplier_management">
              <ClaimSubmission />
            </ProtectedRoute>
          }
        />
        <Route
          path="/supplier/reconciliation-tracker"
          element={
            <ProtectedRoute requiredPermission="supplier_management">
              <ReconciliationTracker />
            </ProtectedRoute>
          }
        />
        <Route
          path="/expense-management/*"
          element={
            <ProtectedRoute requiredPermission="expense_claims">
              <ExpenseManagement />
            </ProtectedRoute>
          }
        />

        {/* Reports Management Routes */}
        <Route
          path="/reports-logs/*"
          element={
            <ProtectedRoute requiredPermission="reports">
              <ReportsManagement />
            </ProtectedRoute>
          }
        />

        {/* Sub Admin Specific Routes */}
        <Route
          path="/dealers/*"
          element={
            <ProtectedRoute requiredPermission="dealers">
              <DealerManagement />
            </ProtectedRoute>
          }
        />

        {/* Sales Executive App Routes */}
        <Route
          path="/se-app/*"
          element={
            <ProtectedRoute requiredPermission="sales.executive.app">
              <SalesExecutiveApp />
            </ProtectedRoute>
          }
        />

        {/* Delivery Executive App Routes */}
        <Route
          path="/de-app/*"
          element={
            <ProtectedRoute requiredPermission="delivery.executive.app">
              <DeliveryExecutiveApp />
            </ProtectedRoute>
          }
        />

        {/* Dealer App Routes */}
        <Route
          path="/dealer-app/order-requests"
          element={
            <ProtectedRoute requiredPermission="dealer.order.requests">
              <DealerOrderRequests />
            </ProtectedRoute>
          }
        />

        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="/debug-permissions" element={<PermissionDebug />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
};

// Placeholder components
const SystemManagement = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">System Management</h1>
    <Routes>
      <Route path="users" element={<UserManagement />} />
      <Route
        path="*"
        element={<div>Select a system option from the sidebar</div>}
      />
    </Routes>
  </div>
);

const ExpenseManagement = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Expense Management</h1>
    <Routes>
      <Route path="expense-head-master" element={<ExpenseHeadMaster />} />
      <Route
        path="claim-approval-flow"
        element={<EmployeeClaimApprovalFlow />}
      />
      <Route
        path="document-upload-verification"
        element={<DocumentUploadVerificationTracker />}
      />
      <Route
        path="*"
        element={<div>Select an expense option from the sidebar</div>}
      />
    </Routes>
  </div>
);

const ReportsManagement = () => (
  <div className="p-6">
    <Routes>
      {/* Profit Analysis Sub-routes */}
      <Route
        path="profit-analysis/bill-wise-profit"
        element={<BillWiseProfitPanel />}
      />
      <Route
        path="profit-analysis/category-product-margin"
        element={<MarginCategory />}
      />
      <Route
        path="profit-analysis/sale-vs-purchase-deviation"
        element={<PriceDeviationReport />}
      />

      {/* Main reports routes */}
      <Route path="activity-logs" element={<ActivityLogs />} />
      <Route path="download-logs" element={<DownloadLogs />} />
      <Route path="dealer-performance" element={<DealerPerformance />} />
      <Route path="balance-sheet" element={<BalanceSheet />} />
      <Route path="audit-trail" element={<AuditTrail />} />
      <Route path="trial-balance" element={<TrialBalance />} />
      <Route path="day-book" element={<DayBook />} />
      <Route path="ratio-analysis" element={<RatioAnalysis />} />
      <Route path="funds-flow" element={<FundsFlow />} />
      <Route path="profit-loss" element={<ProfitLoss />} />
      <Route path="general-ledger" element={<GeneralLedger />} />
      <Route path="gst-reports" element={<GSTReports />} />
      <Route path="aging-report" element={<AgingReport />} />
      <Route path="fixed-assets" element={<FixedAssets />} />
      <Route path="tds" element={<TDSManagement />} />
      <Route path="books-health" element={<BooksHealthCheck />} />
      <Route path="year-end" element={<YearEndChecklist />} />
      <Route path="bank-reconciliation" element={<BankReconciliation />} />
      <Route path="cash-flow" element={<CashFlow />} />
      <Route path="gstr2b-reconciliation" element={<GSTR2BReconciliation />} />

      <Route path="*" element={<div>Select a report from the sidebar</div>} />
    </Routes>
  </div>
);

const SalesPurchaseManagement = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Sales & Purchase Management</h1>
    <Routes>
      <Route path="sales-order-dashboard" element={<SalesOrderDashboard />} />
      <Route path="dealer-discounts" element={<DealerDiscountManagement />} />
      {/* <Route path="po-management" element={<POManagementSystem />} /> */}
      <Route path="grn-entry" element={<GRNEntry />} />
      <Route path="invoicing-dispatch" element={<DealerInvoice />} />
      <Route path="supplier-invoice" element={<SupplierInvoice />} />
      <Route path="supplier-payments" element={<SupplierPaymentManagement />} />
    </Routes>
  </div>
);

const FinanceAccounts = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Finance & Accounts</h1>
    <Routes>
      <Route path="dealer-ledger" element={<DealerLedger />} />
      <Route path="credit-days-monitoring" element={<CreditDays />} />
      <Route path="supplier-ledger" element={<SupplierLedger />} />
      <Route path="cheque-management" element={<ChequeManagement />} />
      <Route path="auto-reconciliation" element={<Reconciliation />} />
    </Routes>
  </div>
);

const WareHouseAndInventory = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Inventory & Warehouse Control</h1>
    <Routes>
      <Route path="ware-house" element={<WarehouseMaster />} />
      <Route path="stock-transfer" element={<StockTransfer />} />
      <Route path="realtime-stock-transfer" element={<RealTimeStockReport />} />
      <Route path="damaged-expired-goods" element={<DamagedExpiredGoods />} />
      <Route
        path="*"
        element={<div>Select an inventory option from the sidebar</div>}
      />
    </Routes>
  </div>
);

const HRMSAdmin = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">HRMS Administration</h1>
    <Routes>
      <Route path="geo-attendance" element={<AttendancePage />} />
      <Route path="shift-mapping" element={<ShiftPage />} />
      <Route path="salary-processing" element={<SalaryPage />} />
      <Route
        path="employee-registration"
        element={<EmployeeRegistrationForm />}
      />
      <Route path="overtime-calculation" element={<OvertimePage />} />
      <Route
        path="*"
        element={<div>Select an HR option from the sidebar</div>}
      />
    </Routes>
  </div>
);

const SupplierIncentiveManagement = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Supplier Management</h1>
    <Routes>
      <Route path="scheme" element={<SchemeAnalysis />} />
      <Route path="purchase-entry" element={<PurchaseEntryWithAutoCalc />} />
      <Route path="analysis" element={<SupplierSchemeEntry />} />
      <Route path="claim-submission" element={<ClaimSubmission />} />
      <Route
        path="reconciliation-tracker"
        element={<ReconciliationTracker />}
      />
      <Route path="users" element={<UserManagement />} />
    </Routes>
  </div>
);

const DealerManagement = () => (
  <div className="p-6">
    <h1 className="mb-4 text-2xl font-bold">Dealer Management</h1>
    <p>Sub Admin access - Assigned dealer management</p>
  </div>
);

const SalesExecutiveApp = () => (
  <div className="w-full">
    <Routes>
      <Route path="attendance"              element={<AttendanceViewer />} />
      <Route path="dealer-visits"           element={<DealerVisitsViewer />} />
      <Route path="dealer-assignment"       element={<SEDealerAssignment />} />
      <Route path="route-plan"              element={<RoutePlanManagement />} />
      <Route path="dealer-insights"         element={<DealerInsightsManagement />} />
      <Route path="product-recommendations" element={<ProductRecommendations />} />
      <Route path="collections"             element={<CollectionViewer />} />
      <Route path="targets"                 element={<TargetManagement />} />
      <Route path="order-requests"          element={<SEOrderRequests />} />
      <Route path="expenses"                element={<SEExpenseViewer />} />
      <Route path="live-tracking"            element={<SELiveTracking />} />
      <Route path="daily-report"             element={<SEDailyReport />} />
      <Route path="post-checkout-activity"   element={<SEPostCheckoutActivity />} />
      <Route path="*" element={<div>Select an option from the sidebar</div>} />
    </Routes>
  </div>
);

const DeliveryExecutiveApp = () => (
  <div className="min-h-full bg-slate-50/80 p-4 md:p-6">
    <Routes>
      <Route path="assignment" element={<DeliveryAssignment />} />
      <Route path="monitoring" element={<DeliveryMonitoring />} />
      <Route path="my-deliveries" element={<MyDeliveries />} />
      <Route path="live-tracking" element={<LiveTracking />} />
      <Route path="route-plan" element={<RoutePlan />} />
      <Route path="collections" element={<Collection />} />
      <Route path="delivery-history" element={<DeliveryHistory />} />
      <Route path="*" element={<div>Select an option from the sidebar</div>} />
    </Routes>
  </div>
);

// Main App with Authentication Provider
const App = () => {
  return (
    <AuthProvider>
      <Router>
        <IdleLogout />
        <NetworkStatusBanner />
        <SessionExpiredModal />
        <AppContent />
      </Router>
    </AuthProvider>
  );
};

export default App;
