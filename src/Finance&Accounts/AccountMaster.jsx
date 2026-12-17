import React, { useState, useEffect, useRef } from 'react';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';
import { Plus, Pencil, Trash2, X, Save, BookMarked, Lock, Search } from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import apiService from '../services/api';

// Keep in step with the accountGroup enum in models/AccountMaster.js
const ACCOUNT_GROUPS = [
  'Capital', 'Reserves & Surplus', 'Loans & Liabilities',
  'Current Liabilities', 'Duties & Taxes',
  'Fixed Assets', 'Current Assets',
  'Sales', 'Indirect Income', 'Purchase',
  'Direct Expenses', 'Indirect Expenses',
  'Sundry Debtors', 'Sundry Creditors',
  'GST Payable', 'GST Input Credit',
  'Other'
];

const ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Income', 'Expense'];

const TYPE_COLORS = {
  Asset:     'bg-blue-50 text-blue-700',
  Liability: 'bg-red-50 text-red-700',
  Equity:    'bg-purple-50 text-purple-700',
  Income:    'bg-green-50 text-green-700',
  Expense:   'bg-orange-50 text-orange-700',
};

const emptyForm = {
  accountName: '', accountGroup: '', accountType: '',
  openingBalance: '', openingBalanceType: 'Dr', description: '', isActive: true
};

const AccountMaster = () => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // account object being edited
  const [form, setForm] = useState(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [search, setSearch] = useState('');
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showForm && !deleteConfirm) {
        openCreate();
      }
    },
    onSave: () => {
      if (!showForm) return false;
      document.querySelector('form[data-account-form]')?.requestSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      loadAccounts();
    },
    onEscape: () => {
      if (deleteConfirm) setDeleteConfirm(null);
      else if (showForm) setShowForm(false);
    },
  });
  const [filterGroup, setFilterGroup] = useState('');
  const [filterType, setFilterType] = useState('');

  useEffect(() => { loadAccounts(); }, []);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      const res = await apiService.getAccountMaster();
      if (res.success) setAccounts(res.accounts || []);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };

  const openEdit = (acc) => {
    setEditing(acc);
    setForm({
      accountName: acc.accountName,
      accountGroup: acc.accountGroup,
      accountType: acc.accountType,
      openingBalance: acc.openingBalance ?? '',
      openingBalanceType: acc.openingBalanceType || 'Dr',
      description: acc.description || '',
      isActive: acc.isActive
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      let res;
      if (editing) {
        res = await apiService.updateAccountMaster(editing._id, form);
      } else {
        res = await apiService.createAccountMaster(form);
      }
      if (res.success) {
        toast.success(res.message);
        setShowForm(false);
        loadAccounts();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save account');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await apiService.deleteAccountMaster(deleteConfirm);
      if (res.success) {
        toast.success('Account deleted');
        setDeleteConfirm(null);
        loadAccounts();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete this account');
    }
  };

  // Group accounts by accountGroup for display
  const filtered = accounts.filter(a => {
    const matchSearch = !search || a.accountName.toLowerCase().includes(search.toLowerCase());
    const matchGroup = !filterGroup || a.accountGroup === filterGroup;
    const matchType = !filterType || a.accountType === filterType;
    return matchSearch && matchGroup && matchType;
  });

  const grouped = filtered.reduce((acc, item) => {
    if (!acc[item.accountGroup]) acc[item.accountGroup] = [];
    acc[item.accountGroup].push(item);
    return acc;
  }, {});

  return (
    <div className="p-6 w-full">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <BookMarked className="w-7 h-7 text-orange-500" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Account Master</h1>
            <p className="text-sm text-gray-500">Chart of Accounts — define your ledger accounts</p>
          </div>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors text-sm">
          <Plus className="w-4 h-4" /> Add Account
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input ref={searchInputRef} type="text" placeholder="Search accounts... (Ctrl+F)"
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400" />
        </div>
        <select value={filterGroup} onChange={e => setFilterGroup(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400">
          <option value="">All Groups</option>
          {ACCOUNT_GROUPS.map(g => <option key={g}>{g}</option>)}
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400">
          <option value="">All Types</option>
          {ACCOUNT_TYPES.map(t => <option key={t}>{t}</option>)}
        </select>
      </div>

      {/* Accounts grouped */}
      {loading && accounts.length === 0 ? (
        <div className="text-center py-16 text-gray-400">Loading accounts...</div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <BookMarked className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No accounts found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group} className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-semibold text-gray-700 text-sm">{group}</h3>
                <span className="text-xs text-gray-400">{items.length} account{items.length !== 1 ? 's' : ''}</span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase border-b border-gray-100">
                    <th className="px-5 py-2 text-left">Account Name</th>
                    <th className="px-5 py-2 text-left">Type</th>
                    <th className="px-5 py-2 text-right">Opening Balance</th>
                    <th className="px-5 py-2 text-left">Description</th>
                    <th className="px-5 py-2 text-center">Status</th>
                    <th className="px-5 py-2 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(acc => (
                    <tr key={acc._id} className="border-t border-gray-50 hover:bg-gray-50/50">
                      <td className="px-5 py-2.5 font-medium text-gray-800 flex items-center gap-2">
                        {acc.isSystem && <Lock className="w-3 h-3 text-gray-400" title="System account" />}
                        {acc.accountName}
                      </td>
                      <td className="px-5 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${TYPE_COLORS[acc.accountType] || 'bg-gray-100 text-gray-600'}`}>
                          {acc.accountType}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-gray-700">
                        {acc.openingBalance > 0
                          ? `₹${acc.openingBalance.toLocaleString('en-IN')} ${acc.openingBalanceType}`
                          : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-gray-500 max-w-xs truncate">{acc.description || '—'}</td>
                      <td className="px-5 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs ${acc.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {acc.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => openEdit(acc)}
                            className="text-blue-500 hover:text-blue-700 p-1 rounded hover:bg-blue-50" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!acc.isSystem && (
                            <button onClick={() => setDeleteConfirm(acc._id)}
                              className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{editing ? 'Edit Account' : 'Add New Account'}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400 hover:text-gray-600" /></button>
            </div>
            <form onSubmit={handleSubmit} data-account-form className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Name *</label>
                <input type="text" required value={form.accountName}
                  onChange={e => setForm(f => ({ ...f, accountName: e.target.value }))}
                  disabled={editing?.isSystem}
                  placeholder="e.g. Capital Account"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 disabled:bg-gray-50 disabled:text-gray-500" />
                {editing?.isSystem && <p className="text-xs text-gray-400 mt-1 flex items-center gap-1"><Lock className="w-3 h-3" /> System account name cannot be changed</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account Group *</label>
                  <select required value={form.accountGroup}
                    onChange={e => setForm(f => ({ ...f, accountGroup: e.target.value }))}
                    disabled={editing?.isSystem}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 disabled:bg-gray-50">
                    <option value="">-- Select --</option>
                    {ACCOUNT_GROUPS.map(g => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account Type *</label>
                  <select required value={form.accountType}
                    onChange={e => setForm(f => ({ ...f, accountType: e.target.value }))}
                    disabled={editing?.isSystem}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 disabled:bg-gray-50">
                    <option value="">-- Select --</option>
                    {ACCOUNT_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Opening Balance</label>
                  <input type="number" min="0" step="0.01" placeholder="0.00"
                    value={form.openingBalance}
                    onChange={e => setForm(f => ({ ...f, openingBalance: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Dr / Cr</label>
                  <select value={form.openingBalanceType}
                    onChange={e => setForm(f => ({ ...f, openingBalanceType: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400">
                    <option value="Dr">Dr (Debit)</option>
                    <option value="Cr">Cr (Credit)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input type="text" placeholder="Optional description..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-400" />
              </div>

              {editing && !editing.isSystem && (
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="isActive" checked={form.isActive}
                    onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                    className="w-4 h-4 text-orange-500 rounded" />
                  <label htmlFor="isActive" className="text-sm text-gray-700">Active</label>
                </div>
              )}

              <div className="flex gap-3 pt-2 justify-end">
                <button type="button" onClick={() => setShowForm(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={loading}
                  className="flex items-center gap-2 px-5 py-2 bg-orange-500 text-white rounded-lg text-sm hover:bg-orange-600 disabled:opacity-50">
                  <Save className="w-4 h-4" />
                  {loading ? 'Saving...' : editing ? 'Update Account' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm">
            <h3 className="font-semibold text-gray-900 mb-2">Delete Account?</h3>
            <p className="text-sm text-gray-500 mb-5">This action cannot be undone.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={handleDelete}
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm hover:bg-red-600">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountMaster;
