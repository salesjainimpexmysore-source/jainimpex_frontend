import React from 'react';
import { useAuth } from '../Context/AuthContext';

const PermissionDebug = () => {
  const { user, hasPermission } = useAuth();

  const testPermissions = [
    'product.master',
    'dealer.master',
    'supplier.master',
    'region.master',
    'category.setup',
    'categories.view',
    'stock',
    'stock.transfer',
    'sales.order.dashboard',
    'po.management',
    'grn.entry',
    'invoice',
    'credit.note',
    'debit.note',
    'employee.registration',
    'attendance.master',
    'generate.salary.slip',
    'dealer.ledger',
    'supplier.ledger',
    'cheque.management',
    'auto.reconciliation',
    'subadmin.activity.logs',
    'bill.wise.profit',
    'category.product.gross.margin',
    'sale.vs.purchase.price.deviation',
    'download.logs',
    'dealer.performance',
    'expense.head.master',
    'expense.management',
    'sales.purchase.management',
    'dealer.specific.discounts',
    'purchasing.points'
  ];

  return (
    <div className="p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">Permission Debug</h2>
      
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-700 mb-2">Current User Info</h3>
        <div className="bg-gray-50 p-4 rounded-lg">
          <p><strong>Name:</strong> {user?.name}</p>
          <p><strong>Role:</strong> {user?.role}</p>
          <p><strong>Status:</strong> {user?.status}</p>
          <p><strong>Permissions Count:</strong> {user?.permissions?.length || 0}</p>
          <p><strong>Permissions:</strong> {user?.permissions?.join(', ') || 'None'}</p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-700 mb-2">Permission Test Results</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {testPermissions.map(permission => (
            <div 
              key={permission}
              className={`p-3 rounded-lg border ${
                hasPermission(permission) 
                  ? 'bg-green-50 border-green-200 text-green-800' 
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{permission}</span>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  hasPermission(permission) 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {hasPermission(permission) ? 'ALLOWED' : 'DENIED'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <h3 className="text-lg font-semibold text-gray-700 mb-2">Quick Test Links</h3>
        <div className="flex flex-wrap gap-2">
          <a 
            href="/masters/products" 
            className="px-3 py-1 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
          >
            Product Master
          </a>
          <a 
            href="/inventory/stock" 
            className="px-3 py-1 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
          >
            Stock Management
          </a>
          <a 
            href="/inventory/stock-transfer" 
            className="px-3 py-1 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
          >
            Stock Transfer
          </a>
          <a 
            href="/sales-purchase/sales-order-dashboard" 
            className="px-3 py-1 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
          >
            Sales Dashboard
          </a>
          <a 
            href="/sales-purchase/po-management" 
            className="px-3 py-1 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
          >
            PO Management
          </a>
        </div>
      </div>
    </div>
  );
};

export default PermissionDebug;
