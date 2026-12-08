import React, { useState } from 'react';
import { Download, Filter, Eye, X, Calculator, Check, Clock, AlertCircle } from 'lucide-react';

const ReconciliationTracker = () => {
  const [reconciliation, setReconciliation] = useState([
    {
      id: 'REC001',
      supplierId: 'SUP001',
      supplierName: 'ABC Industries',
      totalDue: 35000,
      totalPaid: 25000,
      balance: 10000,
      lastUpdated: '2024-03-20',
      claims: [
        { claimId: 'CLM001', amount: 25000, status: 'Approved', PaidAmount: 25000 },
        { claimId: 'CLM003', amount: 10000, status: 'Pending', PaidAmount: 0 }
      ]
    },
    {
      id: 'REC002',
      supplierId: 'SUP002',
      supplierName: 'XYZ Corp',
      totalDue: 20000,
      totalPaid: 20000,
      balance: 0,
      lastUpdated: '2024-03-18',
      claims: [
        { claimId: 'CLM002', amount: 15000, status: 'Approved', PaidAmount: 15000 },
        { claimId: 'CLM004', amount: 5000, status: 'Approved', PaidAmount: 5000 }
      ]
    }
  ]);

  const [showLedgerView, setShowLedgerView] = useState(false);
  const [selectedReconciliation, setSelectedReconciliation] = useState(null);

  const getStatusColor = (status) => {
    switch(status) {
      case 'Approved': return 'text-green-600 bg-green-50';
      case 'Rejected': return 'text-red-600 bg-red-50';
      case 'Pending': return 'text-yellow-600 bg-yellow-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Reconciliation Tracker</h1>
          <p className="text-gray-600">Track and reconcile supplier claims</p>
        </div>

        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Reconciliation Tracker</h3>
            <div className="flex gap-2">
              <button className="flex items-center gap-2 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                <Filter className="w-4 h-4" />
                Filter
              </button>
              <button className="flex items-center gap-2 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg border">
              <div className="flex items-center gap-3">
                <Calculator className="w-8 h-8 text-blue-600" />
                <div>
                  <p className="text-sm text-blue-600 font-medium">Total Due</p>
                  <p className="text-xl font-bold text-blue-800">
                    ₹{reconciliation.reduce((sum, rec) => sum + rec.totalDue, 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-green-50 p-4 rounded-lg border">
              <div className="flex items-center gap-3">
                <Check className="w-8 h-8 text-green-600" />
                <div>
                  <p className="text-sm text-green-600 font-medium">Total Paid</p>
                  <p className="text-xl font-bold text-green-800">
                    ₹{reconciliation.reduce((sum, rec) => sum + rec.totalPaid, 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-yellow-50 p-4 rounded-lg border">
              <div className="flex items-center gap-3">
                <Clock className="w-8 h-8 text-yellow-600" />
                <div>
                  <p className="text-sm text-yellow-600 font-medium">Pending Balance</p>
                  <p className="text-xl font-bold text-yellow-800">
                    ₹{reconciliation.reduce((sum, rec) => sum + rec.balance, 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-gray-50 p-4 rounded-lg border">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-8 h-8 text-gray-600" />
                <div>
                  <p className="text-sm text-gray-600 font-medium">Suppliers</p>
                  <p className="text-xl font-bold text-gray-800">{reconciliation.length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Reconciliation Table */}
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Supplier
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Due
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Paid
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Balance
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Last Updated
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reconciliation.map((rec) => (
                    <tr key={rec.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {rec.supplierName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 font-medium">
                        ₹{rec.totalDue.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-green-600 font-medium">
                        ₹{rec.totalPaid.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        <span className={rec.balance > 0 ? 'text-red-600' : 'text-green-600'}>
                          ₹{rec.balance.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {rec.lastUpdated}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <button
                          onClick={() => {
                            setSelectedReconciliation(rec);
                            setShowLedgerView(true);
                          }}
                          className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                        >
                          <Eye className="w-4 h-4" />
                          View Ledger
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ledger View Modal */}
          {showLedgerView && selectedReconciliation && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-6 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h4 className="text-lg font-semibold">Supplier Ledger</h4>
                    <p className="text-gray-600">{selectedReconciliation.supplierName}</p>
                  </div>
                  <button
                    onClick={() => setShowLedgerView(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-blue-600 font-medium">Total Due</p>
                    <p className="text-xl font-bold text-blue-800">
                      ₹{selectedReconciliation.totalDue.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-green-600 font-medium">Total Paid</p>
                    <p className="text-xl font-bold text-green-800">
                      ₹{selectedReconciliation.totalPaid.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg">
                    <p className="text-sm text-red-600 font-medium">Balance</p>
                    <p className="text-xl font-bold text-red-800">
                      ₹{selectedReconciliation.balance.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Detailed Ledger */}
                <div className="bg-white rounded-lg border overflow-hidden">
                  <div className="px-4 py-3 bg-gray-50 border-b">
                    <h5 className="font-medium">Claim Details</h5>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Claim ID
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Claim Amount
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Status
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Paid Amount
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Variance
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {selectedReconciliation.claims.map((claim) => (
                          <tr key={claim.claimId}>
                            <td className="px-4 py-3 text-sm font-medium text-blue-600">
                              {claim.claimId}
                            </td>
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">
                              ₹{claim.amount.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(claim.status)}`}>
                                {claim.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm font-medium text-green-600">
                              ₹{claim.PaidAmount.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-sm font-medium">
                              <span className={claim.amount - claim.PaidAmount === 0 ? 'text-green-600' : 'text-red-600'}>
                                ₹{(claim.amount - claim.PaidAmount).toLocaleString()}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    onClick={() => setShowLedgerView(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReconciliationTracker;