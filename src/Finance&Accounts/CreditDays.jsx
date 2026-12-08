import React, { useState, useEffect } from 'react';
import { 
  Clock, Plus, Edit3, Trash2, Send, AlertTriangle, CheckCircle, XCircle,
  Calendar, Users, Bell, Filter, Search, Download, DollarSign, Timer, Mail,
  Phone, Building, Eye
} from 'lucide-react';

const CreditDays = () => {
  const [creditAccounts, setCreditAccounts] = useState([
    { 
      id: 1, 
      customer: 'Premium Electronics Ltd.', 
      creditDays: 30, 
      dueDate: '2024-09-15', 
      status: 'Active', 
      lastReminder: '2024-08-01',
      amount: 125000,
      email: 'orders@premiumelectronics.com',
      phone: '+91 98765 43210',
      address: 'Mumbai, Maharashtra'
    },
    { 
      id: 2, 
      customer: 'Global Trading Co.', 
      creditDays: 45, 
      dueDate: '2024-08-25', 
      status: 'Overdue', 
      lastReminder: '2024-08-20',
      amount: 89000,
      email: 'finance@globaltrading.com',
      phone: '+91 87654 32109',
      address: 'Delhi, India'
    },
    { 
      id: 3, 
      customer: 'Tech Solutions Pvt Ltd', 
      creditDays: 60, 
      dueDate: '2024-09-01', 
      status: 'Warning', 
      lastReminder: '2024-08-15',
      amount: 156000,
      email: 'accounts@techsolutions.com',
      phone: '+91 76543 21098',
      address: 'Bangalore, Karnataka'
    }
  ]);
  
  const [formData, setFormData] = useState({ 
    customer: '', 
    creditDays: '', 
    dueDate: '', 
    status: 'Active',
    amount: '',
    email: '',
    phone: '',
    address: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // View modal state
  const [viewAccount, setViewAccount] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleExportClick = () => {
    const json = JSON.stringify(creditAccounts, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'credit_accounts.json';
    a.click();

    URL.revokeObjectURL(url);
  };

  const handleSubmit = () => {
    if (!formData.customer || !formData.creditDays || !formData.dueDate) return;
    const newData = {
      ...formData,
      creditDays: Number(formData.creditDays),
      amount: Number(formData.amount) || 0
    };
    if (editingId) {
      setCreditAccounts(creditAccounts.map(c => c.id === editingId ? { ...newData, id: editingId } : c));
      setEditingId(null);
      showNotification(`${formData.customer} account updated successfully`, 'success');
    } else {
      const newAccount = { ...newData, id: Date.now(), lastReminder: '' };
      setCreditAccounts([...creditAccounts, newAccount]);
      showNotification(`${formData.customer} added to credit monitoring`, 'success');
    }
    setFormData({ 
      customer: '', creditDays: '', dueDate: '', status: 'Active',
      amount: '', email: '', phone: '', address: ''
    });
    setShowAddForm(false);
  };

  const handleEdit = (account) => {
    setFormData({
      customer: account.customer,
      creditDays: account.creditDays.toString(),
      dueDate: account.dueDate,
      status: account.status,
      amount: account.amount.toString(),
      email: account.email,
      phone: account.phone,
      address: account.address
    });
    setEditingId(account.id);
    setShowAddForm(true);
  };

  const handleDelete = (id, customerName) => {
    setCreditAccounts(creditAccounts.filter(c => c.id !== id));
    showNotification(`${customerName} removed from monitoring`, 'info');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({ customer: '', creditDays: '', dueDate: '', status: 'Active', amount: '', email: '', phone: '', address: '' });
    setShowAddForm(false);
  };

  const sendReminder = (account) => {
    const today = new Date().toISOString().split('T')[0];
    const updatedAccounts = creditAccounts.map(a => a.id === account.id ? { ...a, lastReminder: today } : a);
    setCreditAccounts(updatedAccounts);
    showNotification(`Payment reminder sent to ${account.customer}`, 'success');
  };

  const showNotification = (message, type = 'info') => {
    const id = Date.now();
    const newNotification = { id, message, type };
    setNotifications(prev => [...prev, newNotification]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  const getStatusInfo = (status, dueDate) => {
    const today = new Date();
    const due = new Date(dueDate);
    const daysUntilDue = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
    switch(status) {
      case 'Active':
        return { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle, label: 'Active', daysText: daysUntilDue > 0 ? `${daysUntilDue} days remaining` : 'Due today' };
      case 'Warning':
        return { color: 'text-yellow-600', bg: 'bg-yellow-100', icon: AlertTriangle, label: 'Warning', daysText: daysUntilDue > 0 ? `${daysUntilDue} days remaining` : 'Due today' };
      case 'Overdue':
        return { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle, label: 'Overdue', daysText: `${Math.abs(daysUntilDue)} days overdue` };
      default:
        return { color: 'text-gray-600', bg: 'bg-gray-100', icon: Clock, label: status, daysText: '' };
    }
  };

  const filteredAccounts = creditAccounts.filter(account => {
    const matchesSearch = account.customer.toLowerCase().includes(searchTerm.toLowerCase()) || account.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || account.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredAccounts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedAccounts = filteredAccounts.slice(startIndex, startIndex + itemsPerPage);

  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  const totalAmount = creditAccounts.reduce((sum, acc) => sum + acc.amount, 0);
  const overdueAmount = creditAccounts.filter(acc => acc.status === 'Overdue').reduce((sum, acc) => sum + acc.amount, 0);
  const activeCount = creditAccounts.filter(acc => acc.status === 'Active').length;
  const overdueCount = creditAccounts.filter(acc => acc.status === 'Overdue').length;

  useEffect(() => {
    const updateStatuses = () => {
      const today = new Date();
      const updatedAccounts = creditAccounts.map(account => {
        const dueDate = new Date(account.dueDate);
        const daysUntilDue = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
        let newStatus = account.status;
        if (daysUntilDue < 0) newStatus = 'Overdue';
        else if (daysUntilDue <= 7) newStatus = 'Warning';
        else if (daysUntilDue > 7) newStatus = 'Active';
        return { ...account, status: newStatus };
      });
      setCreditAccounts(updatedAccounts);
    };
    const interval = setInterval(updateStatuses, 24 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [creditAccounts]);

  return (
    <div className="min-h-screen p-6 bg-gradient-to-br from-slate-50 to-purple-50">
      <div className="mx-auto max-w-7xl">
        {/* Notifications */}
        <div className="fixed z-50 space-y-2 top-4 right-4">
          {notifications.map(notification => (
            <div
              key={notification.id}
              className={`px-6 py-3 rounded-lg shadow-lg text-white ${
                notification.type === 'success' ? 'bg-green-600' :
                notification.type === 'error' ? 'bg-red-600' : 'bg-blue-600'
              }`}
            >
              <div className="flex items-center gap-2"><Bell className="w-4 h-4" />{notification.message}</div>
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-600 shadow-lg rounded-xl"><Clock className="w-8 h-8 text-white" /></div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Credit Days Monitoring</h1>
                <p className="mt-1 text-gray-600">Track and manage customer credit terms and payment schedules</p>
              </div>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-2 px-6 py-3 text-white transition-colors bg-purple-600 shadow-lg rounded-xl hover:bg-purple-700 hover:shadow-xl"
            >
              <Plus className="w-5 h-5" /> Add Customer
            </button>
          </div>

          {/* Search and Filter */}
          <div className="p-4 mb-6 bg-white border border-gray-100 shadow-sm rounded-xl">
            <div className="flex flex-col gap-4 md:flex-row">
              <div className="relative flex-1">
                <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
                <input
                  type="text"
                  placeholder="Search customers by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full py-3 pl-10 pr-4 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div className="flex gap-3">
                <div className="relative">
                  <Filter className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="py-3 pl-10 pr-8 bg-white border border-gray-200 rounded-lg appearance-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  >
                    <option value="all">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Warning">Warning</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
                <button
                  onClick={handleExportClick}
                  className="flex items-center gap-2 px-4 py-3 text-gray-600 transition-colors border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <Download className="w-5 h-5" /> Export
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-6 mb-8 md:grid-cols-2 lg:grid-cols-4">
          <SummaryCard label="Total Credit Amount" value={`₹${totalAmount.toLocaleString()}`} subtext={`${creditAccounts.length} accounts`} icon={<DollarSign className="w-6 h-6 text-blue-600" />} bgColor="bg-[#EF7F1B]/10" textColor="text-blue-600" />
          <SummaryCard label="Active Accounts" value={activeCount} subtext="On track payments" icon={<CheckCircle className="w-6 h-6 text-green-600" />} bgColor="bg-green-100" textColor="text-green-600" />
          <SummaryCard label="Overdue Accounts" value={overdueCount} subtext="Need attention" icon={<XCircle className="w-6 h-6 text-red-600" />} bgColor="bg-red-100" textColor="text-red-600" />
          <SummaryCard label="Overdue Amount" value={`₹${overdueAmount.toLocaleString()}`} subtext="Requires follow-up" icon={<AlertTriangle className="w-6 h-6 text-red-600" />} bgColor="bg-red-100" textColor="text-red-600" />
        </div>

        {/* Add/Edit Form Modal */}
        {showAddForm && (
          <FormModal
            editingId={editingId}
            formData={formData}
            handleChange={handleChange}
            cancelEdit={cancelEdit}
            handleSubmit={handleSubmit}
          />
        )}

        {/* View Modal */}
        {showViewModal && (
          <ViewModal
            account={viewAccount}
            onClose={() => setShowViewModal(false)}
          />
        )}

        {/* Credit Accounts Table */}
        <div className="overflow-hidden bg-white border border-gray-100 shadow-sm rounded-xl">
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
              <Users className="w-5 h-5" />
              Credit Accounts ({filteredAccounts.length})
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Customer</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Credit Terms</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Due Date</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Amount</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Status</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Last Reminder</th>
                  <th className="px-6 py-4 text-sm font-medium text-left text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedAccounts.map(account => {
                  const statusInfo = getStatusInfo(account.status, account.dueDate);
                  const StatusIcon = statusInfo.icon;
                  return (
                    <tr key={account.id} className="transition-colors hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 bg-purple-100 rounded-full">
                            <Building className="w-5 h-5 text-purple-600" />
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900">{account.customer}</div>
                            <div className="flex items-center gap-1 text-sm text-gray-500">
                              <Mail className="w-3 h-3" />{account.email}
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-400">
                              <Phone className="w-3 h-3" />{account.phone}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Timer className="w-4 h-4 text-blue-500" />
                          <span className="font-medium text-blue-600">{account.creditDays} days</span>
                        </div>
                        <div className="text-sm text-gray-500">{statusInfo.daysText}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          <span className="text-gray-700">{new Date(account.dueDate).toLocaleDateString()}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-900">₹{account.amount.toLocaleString()}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {account.lastReminder ? new Date(account.lastReminder).toLocaleDateString() : 'Not sent'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => {
                              setViewAccount(account);
                              setShowViewModal(true);
                            }} 
                            className="p-2 text-indigo-600 transition-colors rounded-lg hover:bg-indigo-50" 
                            title="View Account"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => sendReminder(account)} className="p-2 text-green-600 transition-colors rounded-lg hover:bg-green-50" title="Send Reminder">
                            <Send className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleEdit(account)} className="p-2 text-blue-600 transition-colors rounded-lg hover:bg-blue-50" title="Edit Account">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(account.id, account.customer)} className="p-2 text-red-600 transition-colors rounded-lg hover:bg-red-50" title="Delete Account">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredAccounts.length > 0 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1}–{Math.min(startIndex + itemsPerPage, filteredAccounts.length)} of {filteredAccounts.length}
              </p>
              <div className="flex items-center gap-3">
                <label htmlFor="itemsPerPage" className="text-sm text-gray-600">Rows per page:</label>
                <select
                  id="itemsPerPage"
                  value={itemsPerPage}
                  onChange={handleItemsPerPageChange}
                  className="p-1 border border-gray-300 rounded-md"
                >
                  {[10, 20, 50].map(size => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-1 border rounded ${currentPage === 1 ? "text-gray-400 cursor-not-allowed" : "hover:bg-gray-100"}`}
                >
                  Prev
                </button>
                {[...Array(totalPages)].map((_, index) => {
                  const page = index + 1;
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 border rounded ${page === currentPage ? "bg-purple-600 text-white" : "hover:bg-gray-100"}`}
                    >
                      {page}
                    </button>
                  );
                })}
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className={`px-3 py-1 border rounded ${currentPage === totalPages ? "text-gray-400 cursor-not-allowed" : "hover:bg-gray-100"}`}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {filteredAccounts.length === 0 && (
          <div className="py-12 text-center">
            <Clock className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="mb-2 text-lg font-medium text-gray-900">No credit accounts found</h3>
            <p className="mb-4 text-gray-500">
              {searchTerm || filterStatus !== 'all' 
                ? "Try adjusting your search or filter criteria" 
                : "Get started by adding your first credit customer"}
            </p>
            {!searchTerm && filterStatus === 'all' && (
              <button
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-2 px-6 py-3 text-white transition-colors bg-purple-600 rounded-lg hover:bg-purple-700"
              >
                <Plus className="w-4 h-4" />
                Add First Customer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Summary card subcomponent for clean code reuse
const SummaryCard = ({ label, value, subtext, icon, bgColor = 'bg-[#EF7F1B]/10', textColor = 'text-blue-600' }) => (
  <div className="p-6 transition-shadow bg-white border border-gray-100 shadow-sm rounded-xl hover:shadow-md">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-600">{label}</p>
        <p className={`text-2xl font-bold ${textColor}`}>{value}</p>
        <p className="mt-1 text-sm text-gray-500">{subtext}</p>
      </div>
      <div className={`p-3 rounded-lg ${bgColor}`}>
        {icon}
      </div>
    </div>
  </div>
);

// Form modal subcomponent: replicate form inputs from your existing code here for brevity
const FormModal = ({ editingId, formData, handleChange, cancelEdit, handleSubmit }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
    <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
      <div className="p-6 border-b border-gray-100">
        <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <Plus className="w-5 h-5" />
          {editingId ? 'Edit Customer Account' : 'Add New Customer Account'}
        </h3>
      </div>
      <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Customer Name</label>
          <input
            type="text" name="customer" value={formData.customer} onChange={handleChange} required
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Credit Days</label>
          <input
            type="number" name="creditDays" value={formData.creditDays} onChange={handleChange} required
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Due Date</label>
          <input
            type="date" name="dueDate" value={formData.dueDate} onChange={handleChange} required
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Status</label>
          <select
            name="status" value={formData.status} onChange={handleChange} required
            className="w-full px-4 py-3 transition-colors bg-white border border-gray-200 rounded-lg appearance-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="Active">Active</option>
            <option value="Warning">Warning</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Credit Amount</label>
          <input
            type="number" name="amount" value={formData.amount} onChange={handleChange}
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Email</label>
          <input
            type="email" name="email" value={formData.email} onChange={handleChange}
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Phone</label>
          <input
            type="tel" name="phone" value={formData.phone} onChange={handleChange}
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">Address</label>
          <input
            type="text" name="address" value={formData.address} onChange={handleChange}
            className="w-full px-4 py-3 transition-colors border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
        <button onClick={cancelEdit} className="px-6 py-3 text-gray-600 transition-colors border border-gray-200 rounded-lg hover:bg-gray-50">
          Cancel
        </button>
        <button onClick={handleSubmit} className="px-6 py-3 text-white transition-colors bg-purple-600 rounded-lg hover:bg-purple-700">
          {editingId ? 'Update' : 'Add'} Customer
        </button>
      </div>
    </div>
  </div>
);

// View Modal component with print capability
const ViewModal = ({ account, onClose }) => {
  if (!account) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="mb-4 text-xl font-semibold text-gray-900">
          Customer Account Details
        </h3>
        <div>
          <p><strong>Name:</strong> {account.customer}</p>
          <p><strong>Email:</strong> {account.email}</p>
          <p><strong>Phone:</strong> {account.phone}</p>
          <p><strong>Address:</strong> {account.address}</p>
          <p><strong>Credit Terms:</strong> {account.creditDays} days</p>
          <p><strong>Due Date:</strong> {new Date(account.dueDate).toLocaleDateString()}</p>
          <p><strong>Status:</strong> {account.status}</p>
          <p><strong>Amount:</strong> ₹{account.amount.toLocaleString()}</p>
          <p><strong>Last Reminder:</strong> {account.lastReminder ? new Date(account.lastReminder).toLocaleDateString() : 'Not sent'}</p>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button 
            onClick={onClose} 
            className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Close
          </button>
          <button 
            onClick={handlePrint} 
            className="px-6 py-3 text-white bg-purple-600 rounded-lg hover:bg-purple-700"
          >
            Print
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreditDays;
