import React, { useState, useEffect, useRef } from 'react';
import {
  Receipt, Send, ArrowLeftRight, Save,
  AlertCircle, CheckCircle, Search, Wallet, Building2, Banknote,
  BookOpen, Plus, Trash2, X, Zap, FileText, Eye
} from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import apiService from '../services/api';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';

const JV_GROUPS = [
  'Capital','Reserves & Surplus','Loans & Liabilities','Current Liabilities','Duties & Taxes',
  'Fixed Assets','Current Assets','Sales','Indirect Income','Purchase','Direct Expenses','Indirect Expenses','Other'
];
const JV_TYPES = ['Journal','Opening Entry','Depreciation','GST Adjustment'];
const emptyJVLine = () => ({ accountName:'', accountGroup:'', debit:'', credit:'', narration:'' });

const VoucherEntry = () => {
  const [activeTab, setActiveTab] = useState('receipt');
  const [loading, setLoading] = useState(false);

  useTallyShortcuts({
    onSave: () => {
      const form = document.querySelector('form[data-voucher-form]');
      if (!form) return false;
      form.requestSubmit();
    },
    onRefresh: () => {
      loadBalances();
      if (activeTab === 'jv') loadJVVouchers(currentPage);
      else loadVouchers(currentPage);
    },
    onEscape: () => {
      if (showSplitPreview) setShowSplitPreview(false);
      else if (showDealerDropdown) setShowDealerDropdown(false);
      else if (showSupplierDropdown) setShowSupplierDropdown(false);
    },
  });
  const [dealers, setDealers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [showSplitPreview, setShowSplitPreview] = useState(false);
  const [splitPreview, setSplitPreview] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [dealerSearch, setDealerSearch] = useState('');
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [balances, setBalances] = useState({ cashBalance:0, bankBalances:[], totalBankBalance:0 });
  const receiptIdempotencyKey = useRef(null);

  // Journal Voucher state
  const [jvForm, setJvForm] = useState({
    voucherDate: new Date().toISOString().split('T')[0],
    voucherType: 'Journal', narration: '',
    entries: [emptyJVLine(), emptyJVLine()]
  });
  const [jvVouchers, setJvVouchers] = useState([]);
  const [jvLoading, setJvLoading] = useState(false);
  const [jvCancelModal, setJvCancelModal] = useState(null);
  const [jvCancelReason, setJvCancelReason] = useState('');
  const [jvPage, setJvPage] = useState(1);
  const [jvPagination, setJvPagination] = useState({ totalPages:1, totalRecords:0 });
  const [jvFilterType, setJvFilterType] = useState('all'); // 'all', 'manual', 'automatic'
  const [jvViewModal, setJvViewModal] = useState(null);
  const [voucherViewModal, setVoucherViewModal] = useState(null); // for Receipt/Payment/Contra

  const jvTotalDebit = jvForm.entries.reduce((s,e) => s+(parseFloat(e.debit)||0), 0);
  const jvTotalCredit = jvForm.entries.reduce((s,e) => s+(parseFloat(e.credit)||0), 0);
  const jvIsBalanced = Math.abs(jvTotalDebit-jvTotalCredit)<0.01 && jvTotalDebit>0;

  const [formData, setFormData] = useState({
    voucherDate: new Date().toISOString().split('T')[0],
    partyType:'Dealer', partyId:'', partyName:'',
    transactionMode:'Cash', bankAccount:'',
    chequeNumber:'', chequeDate:'', upiTransactionId:'', referenceNumber:'',
    totalAmount:'', narration:'', notes:'',
    splitFrequency:1, splitDirection:'backward', checkDuplicates:true,
    fromAccountType:'Cash', fromAccountId:'', toAccountType:'Bank', toAccountId:''
  });

  useEffect(() => {
    loadDealers(); loadSuppliers(); loadBankAccounts(); loadBalances();
    if (activeTab === 'journal') loadJVVouchers();
    else loadVouchers();
  }, [activeTab, jvFilterType]);

  useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest('.dealer-dropdown-container')) setShowDealerDropdown(false);
      if (!e.target.closest('.supplier-dropdown-container')) setShowSupplierDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadDealers = async () => {
    try { const r = await apiService.getDealers({ limit: 1000 }); if (r.success) setDealers(r.dealers||[]); } catch { /* non-blocking page refresh failure */ }
  };
  const loadSuppliers = async () => {
    try { const r = await apiService.getSuppliers({ limit: 1000 }); if (r.success) setSuppliers(r.suppliers||r.data||[]); } catch { /* non-blocking page refresh failure */ }
  };
  const loadBankAccounts = async () => {
    try { const r = await apiService.getBankAccounts(); if (r.success) setBankAccounts(r.data||[]); } catch { /* non-blocking page refresh failure */ }
  };
  const loadBalances = async () => {
    try {
      const r = await apiService.getBalances();
      if (r.success) setBalances({ cashBalance:r.cashBalance||0, bankBalances:r.bankBalances||[], totalBankBalance:r.totalBankBalance||0 });
    } catch { /* non-blocking page refresh failure */ }
  };
  const loadVouchers = async (page=1) => {
    try {
      setLoading(true);
      const type = activeTab==='receipt'?'Receipt':activeTab==='payment'?'Payment':'Contra';
      const r = await apiService.getVouchers({ voucherType:type, page, limit:itemsPerPage });
      if (r.success) {
        setVouchers(r.vouchers||[]);
        if (r.pagination) { setCurrentPage(r.pagination.currentPage); setTotalPages(r.pagination.totalPages); setTotalRecords(r.pagination.totalRecords); }
      }
    } catch { /* non-blocking page refresh failure */ } finally { setLoading(false); }
  };
  const loadJVVouchers = async (page=1) => {
    try {
      setJvLoading(true);
      const params = { page, limit:20 };
      if (jvFilterType === 'automatic') params.isAutoGenerated = true;
      if (jvFilterType === 'manual') params.isAutoGenerated = false;
      const r = await apiService.getJournalVouchers(params);
      if (r.success) { setJvVouchers(r.vouchers||[]); setJvPagination(r.pagination||{}); setJvPage(page); }
    } catch { /* non-blocking page refresh failure */ } finally { setJvLoading(false); }
  };

  const handlePageChange = (p) => { if (p>=1&&p<=totalPages) { setCurrentPage(p); loadVouchers(p); } };
  const handleItemsPerPageChange = (n) => { setItemsPerPage(n); setCurrentPage(1); loadVouchers(1); };

  const handlePreviewCashSplit = async () => {
    if (!formData.totalAmount || formData.transactionMode!=='Cash') return;
    try {
      const r = await apiService.getCashSplitPreview(formData.totalAmount, formData.voucherDate);
      if (r.success && r.requiresSplitting) { setSplitPreview(r.preview); setShowSplitPreview(true); }
    } catch { /* non-blocking page refresh failure */ }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      let response;
      if (activeTab==='receipt') {
        if (!receiptIdempotencyKey.current) {
          receiptIdempotencyKey.current = globalThis.crypto?.randomUUID?.()
            || `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        }
        response = await apiService.createReceiptVoucher(
          { ...formData, confirmSplit:true, splitFrequency:formData.splitFrequency||1, splitDirection:formData.splitDirection||'backward', checkDuplicates:formData.checkDuplicates!==false },
          receiptIdempotencyKey.current
        );
      } else if (activeTab==='payment') {
        response = await apiService.createPaymentVoucher({ ...formData, confirmSplit:true, splitFrequency:formData.splitFrequency||1, splitDirection:formData.splitDirection||'backward', checkDuplicates:formData.checkDuplicates!==false });
      } else if (activeTab==='contra') {
        response = await apiService.createContraVoucher(formData);
      }
      if (response.success) { receiptIdempotencyKey.current = null; toast.success(response.message||'Voucher created successfully'); resetForm(); loadVouchers(); loadBalances(); setShowSplitPreview(false); }
    } catch(e) { toast.error(e.response?.data?.message||'Failed to create voucher'); }
    finally { setLoading(false); }
  };

  const resetForm = () => {
    setFormData({ voucherDate:new Date().toISOString().split('T')[0], partyType:'Dealer', partyId:'', partyName:'', transactionMode:'Cash', bankAccount:'', chequeNumber:'', chequeDate:'', upiTransactionId:'', referenceNumber:'', totalAmount:'', narration:'', notes:'', splitFrequency:1, splitDirection:'backward', checkDuplicates:true, fromAccountType:'Cash', fromAccountId:'', toAccountType:'Bank', toAccountId:'' });
    setSplitPreview(null);
    setDealerSearch(''); setSupplierSearch('');
  };

  const handleDealerChange = (dealer) => {
    setFormData({ ...formData, partyId:dealer._id, partyName:dealer.name });
    setDealerSearch(dealer.name); setShowDealerDropdown(false);
  };

  const handleSupplierChange = (supplier) => {
    setFormData({ ...formData, partyId:supplier._id, partyName:supplier.name });
    setSupplierSearch(supplier.name); setShowSupplierDropdown(false);
  };

  const filteredDealers = dealers.filter(d =>
    d.name.toLowerCase().includes(dealerSearch.toLowerCase()) ||
    d.code.toLowerCase().includes(dealerSearch.toLowerCase())
  );

  const filteredSuppliers = suppliers.filter(s =>
    (s.name||'').toLowerCase().includes(supplierSearch.toLowerCase()) ||
    (s.code||'').toLowerCase().includes(supplierSearch.toLowerCase())
  );

  // JV handlers
  const handleJVSubmit = async (e) => {
    e.preventDefault();
    if (!jvIsBalanced) { toast.error('Debits must equal Credits'); return; }
    const filled = jvForm.entries.filter(e => e.accountName && e.accountGroup);
    if (filled.length<2) { toast.error('At least 2 complete entries required'); return; }
    try {
      setJvLoading(true);
      const r = await apiService.createJournalVoucher({ ...jvForm, entries:filled });
      if (r.success) {
        toast.success(`${r.voucher.voucherNumber} posted`);
        setJvForm({ voucherDate:new Date().toISOString().split('T')[0], voucherType:'Journal', narration:'', entries:[emptyJVLine(),emptyJVLine()] });
        loadJVVouchers();
      }
    } catch(err) { toast.error(err.response?.data?.message||'Failed'); }
    finally { setJvLoading(false); }
  };

  const handleJVCancel = async () => {
    if (!jvCancelReason.trim()) { toast.error('Reason required'); return; }
    try {
      const r = await apiService.cancelJournalVoucher(jvCancelModal, { cancelReason:jvCancelReason });
      if (r.success) { toast.success('Cancelled'); setJvCancelModal(null); setJvCancelReason(''); loadJVVouchers(); }
    } catch(err) { toast.error(err.response?.data?.message||'Failed'); }
  };

  const updateJVEntry = (idx, field, value) => {
    const entries = [...jvForm.entries];
    entries[idx] = { ...entries[idx], [field]:value };
    setJvForm(f => ({ ...f, entries }));
  };

  // ── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
          <Receipt className="w-8 h-8 text-blue-600" /> Voucher Entry
        </h1>
        <p className="text-gray-600 mt-1">Create receipt, payment, contra and journal vouchers</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {[
            { id:'receipt', label:'Receipt Voucher (F2)', Icon:Receipt },
            { id:'payment', label:'Payment Voucher (F3)', Icon:Send },
            { id:'contra',  label:'Contra Voucher (F4)',  Icon:ArrowLeftRight },
            { id:'journal', label:'Journal Voucher (F5)', Icon:BookOpen },
          ].map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors whitespace-nowrap ${activeTab===id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600 hover:text-gray-800'}`}>
              {React.createElement(Icon, { className: 'w-5 h-5' })} {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── JOURNAL VOUCHER FORM ── */}
      {activeTab === 'journal' && (
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Create Journal Entry</h2>
          <form onSubmit={handleJVSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Voucher Date *</label>
                <input type="date" required value={jvForm.voucherDate}
                  onChange={e => setJvForm(f=>({...f,voucherDate:e.target.value}))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Voucher Type</label>
                <select value={jvForm.voucherType} onChange={e=>setJvForm(f=>({...f,voucherType:e.target.value}))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm">
                  {JV_TYPES.map(t=><option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Narration</label>
                <input type="text" placeholder="Overall narration..." value={jvForm.narration}
                  onChange={e=>setJvForm(f=>({...f,narration:e.target.value}))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-gray-50 text-gray-600 text-xs uppercase">
                    <th className="px-3 py-2 text-left w-1/4">Account Name *</th>
                    <th className="px-3 py-2 text-left w-1/4">Account Group *</th>
                    <th className="px-3 py-2 text-right w-28">Debit (₹)</th>
                    <th className="px-3 py-2 text-right w-28">Credit (₹)</th>
                    <th className="px-3 py-2 text-left">Narration</th>
                    <th className="px-3 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {jvForm.entries.map((entry, idx) => (
                    <tr key={idx} className="border-t border-gray-100">
                      <td className="px-2 py-1">
                        <input type="text" placeholder="e.g. Capital Account" value={entry.accountName}
                          onChange={e=>updateJVEntry(idx,'accountName',e.target.value)}
                          className="w-full px-2 py-1.5 border border-gray-200 rounded text-sm" />
                      </td>
                      <td className="px-2 py-1">
                        <select value={entry.accountGroup} onChange={e=>updateJVEntry(idx,'accountGroup',e.target.value)}
                          className="w-full px-2 py-1.5 border border-gray-200 rounded text-sm">
                          <option value="">-- Select --</option>
                          {JV_GROUPS.map(g=><option key={g}>{g}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-1">
                        <input type="number" min="0" step="0.01" placeholder="0.00" value={entry.debit}
                          onChange={e=>updateJVEntry(idx,'debit',e.target.value)}
                          className="w-full px-2 py-1.5 border border-gray-200 rounded text-sm text-right" />
                      </td>
                      <td className="px-2 py-1">
                        <input type="number" min="0" step="0.01" placeholder="0.00" value={entry.credit}
                          onChange={e=>updateJVEntry(idx,'credit',e.target.value)}
                          className="w-full px-2 py-1.5 border border-gray-200 rounded text-sm text-right" />
                      </td>
                      <td className="px-2 py-1">
                        <input type="text" placeholder="Line narration..." value={entry.narration}
                          onChange={e=>updateJVEntry(idx,'narration',e.target.value)}
                          className="w-full px-2 py-1.5 border border-gray-200 rounded text-sm" />
                      </td>
                      <td className="px-2 py-1 text-center">
                        <button type="button" onClick={()=>setJvForm(f=>({...f,entries:f.entries.filter((_,i)=>i!==idx)}))}
                          disabled={jvForm.entries.length<=2} className="text-red-400 hover:text-red-600 disabled:opacity-30">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-gray-200 font-semibold bg-gray-50">
                    <td colSpan={2} className="px-3 py-2 text-right text-gray-700 text-sm">Total</td>
                    <td className="px-3 py-2 text-right text-blue-700">₹{jvTotalDebit.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right text-green-700">₹{jvTotalCredit.toFixed(2)}</td>
                    <td colSpan={2} className="px-3 py-2 text-sm">
                      {jvTotalDebit>0 && (jvIsBalanced
                        ? <span className="flex items-center gap-1 text-green-600"><CheckCircle className="w-3.5 h-3.5"/>Balanced</span>
                        : <span className="flex items-center gap-1 text-red-500"><AlertCircle className="w-3.5 h-3.5"/>Diff: ₹{Math.abs(jvTotalDebit-jvTotalCredit).toFixed(2)}</span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button type="button" onClick={()=>setJvForm(f=>({...f,entries:[...f.entries,emptyJVLine()]}))}
                className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium">
                <Plus className="w-4 h-4"/> Add Line
              </button>
              <div className="flex gap-3">
                <button type="button"
                  onClick={()=>setJvForm({voucherDate:new Date().toISOString().split('T')[0],voucherType:'Journal',narration:'',entries:[emptyJVLine(),emptyJVLine()]})}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm">Reset</button>
                <button type="submit" disabled={jvLoading||!jvIsBalanced}
                  className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm">
                  <Save className="w-4 h-4"/> {jvLoading?'Posting...':'Post Journal Entry'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── RECEIPT / PAYMENT FORM ── */}
      {(activeTab==='receipt'||activeTab==='payment') && (
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            {activeTab==='receipt'?'Create Receipt Voucher':'Create Payment Voucher'}
          </h2>
          <form onSubmit={handleSubmit} data-voucher-form className="space-y-4">
            {/* Balance widget */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                <Wallet className="w-4 h-4 mr-2"/> Available Balances
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="bg-white rounded-lg p-3 border border-gray-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-600">Cash in Hand</span>
                    <Banknote className="w-4 h-4 text-green-600"/>
                  </div>
                  <p className="text-lg font-bold text-gray-900 mt-1">₹{balances.cashBalance.toLocaleString('en-IN')}</p>
                </div>
                {balances.bankBalances.map(bank => (
                  <div key={bank._id} className="bg-white rounded-lg p-3 border border-gray-200">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">{bank.accountName}</span>
                      <Building2 className="w-4 h-4 text-blue-600"/>
                    </div>
                    <p className="text-lg font-bold text-gray-900 mt-1">₹{bank.currentBalance.toLocaleString('en-IN')}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Voucher Date *</label>
                <input type="date" required value={formData.voucherDate}
                  onChange={e=>setFormData({...formData,voucherDate:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Party Type *</label>
                <select value={formData.partyType} onChange={e=>{setFormData({...formData,partyType:e.target.value,partyId:'',partyName:''});setDealerSearch('');setSupplierSearch('');}}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="Dealer">Dealer</option>
                  <option value="Supplier">Supplier</option>
                  <option value="Family/Friends">Family/Friends</option>
                  <option value="Other">Other</option>
                  <option value="Internal">Internal</option>
                </select>
              </div>

              {formData.partyType==='Dealer' ? (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Dealer *</label>
                  <div className="relative dealer-dropdown-container">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4"/>
                      <input type="text" required placeholder="Search dealer by name or code..."
                        value={dealerSearch}
                        onChange={e=>{setDealerSearch(e.target.value);setShowDealerDropdown(true);}}
                        onFocus={()=>setShowDealerDropdown(true)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
                    </div>
                    {showDealerDropdown && filteredDealers.length>0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {filteredDealers.map(dealer=>(
                          <div key={dealer._id} onClick={()=>handleDealerChange(dealer)}
                            className="px-3 py-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0">
                            <div className="font-medium text-sm text-gray-900">{dealer.name}</div>
                            <div className="text-xs text-gray-600">{dealer.code}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : formData.partyType==='Supplier' ? (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Supplier *</label>
                  <div className="relative supplier-dropdown-container">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4"/>
                      <input type="text" required placeholder="Search supplier by name or code..."
                        value={supplierSearch}
                        onChange={e=>{setSupplierSearch(e.target.value);setShowSupplierDropdown(true);}}
                        onFocus={()=>setShowSupplierDropdown(true)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
                    </div>
                    {showSupplierDropdown && filteredSuppliers.length>0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {filteredSuppliers.map(supplier=>(
                          <div key={supplier._id} onClick={()=>handleSupplierChange(supplier)}
                            className="px-3 py-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0">
                            <div className="font-medium text-sm text-gray-900">{supplier.name}</div>
                            <div className="text-xs text-gray-600">{supplier.code}{supplier.companyName?` · ${supplier.companyName}`:''}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {formData.partyId && (
                    <p className="text-xs text-green-600 mt-1">Selected: {formData.partyName}</p>
                  )}
                </div>
              ) : (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Party Name *</label>
                  <input type="text" required value={formData.partyName}
                    onChange={e=>setFormData({...formData,partyName:e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter party name"/>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Transaction Mode *</label>
                <select value={formData.transactionMode} onChange={e=>setFormData({...formData,transactionMode:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="NEFT">NEFT</option>
                  <option value="RTGS">RTGS</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Amount * {formData.transactionMode==='Cash'&&formData.totalAmount>10000&&<span className="text-xs text-orange-600">(Will be split)</span>}
                </label>
                <input type="number" required step="0.01" value={formData.totalAmount}
                  onChange={e=>setFormData({...formData,totalAmount:e.target.value})}
                  onBlur={handlePreviewCashSplit}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="0.00"/>
              </div>

              {formData.transactionMode!=='Cash' && (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bank Account *</label>
                  <select required value={formData.bankAccount} onChange={e=>setFormData({...formData,bankAccount:e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Select Bank Account --</option>
                    {bankAccounts.map(a=><option key={a._id} value={a._id}>{a.accountName} - {a.accountNumber}</option>)}
                  </select>
                </div>
              )}

              {formData.transactionMode==='Cheque' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cheque Number *</label>
                    <input type="text" required value={formData.chequeNumber} onChange={e=>setFormData({...formData,chequeNumber:e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cheque Date *</label>
                    <input type="date" required value={formData.chequeDate} onChange={e=>setFormData({...formData,chequeDate:e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
                  </div>
                </>
              )}

              {formData.transactionMode==='UPI' && (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">UPI Transaction ID</label>
                  <input type="text" value={formData.upiTransactionId} onChange={e=>setFormData({...formData,upiTransactionId:e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="UPI transaction reference"/>
                </div>
              )}

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Narration</label>
                <textarea value={formData.narration} onChange={e=>setFormData({...formData,narration:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" rows="2"
                  placeholder="Enter narration..."/>
              </div>
            </div>

            {formData.transactionMode==='Cash' && (
              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Cash Split Configuration</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Split Direction</label>
                    <div className="flex gap-2">
                      {['backward','forward'].map(dir=>(
                        <button key={dir} type="button" onClick={()=>setFormData({...formData,splitDirection:dir})}
                          className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${formData.splitDirection===dir?'bg-blue-600 text-white':'bg-white text-gray-700 border border-gray-300'}`}>
                          {dir==='backward'?'← Backward':'Forward →'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Day Interval</label>
                    <select value={formData.splitFrequency} onChange={e=>setFormData({...formData,splitFrequency:parseInt(e.target.value)})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                      <option value={1}>1 day</option><option value={2}>2 days</option><option value={3}>3 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Conflict Detection</label>
                    <label className="flex items-center cursor-pointer">
                      <input type="checkbox" checked={formData.checkDuplicates} onChange={e=>setFormData({...formData,checkDuplicates:e.target.checked})} className="w-4 h-4 text-blue-600 rounded"/>
                      <span className="ml-2 text-sm text-gray-700">Check for existing entries</span>
                    </label>
                  </div>
                </div>
                <p className="text-xs text-gray-600 mt-3">
                  {formData.splitDirection==='backward'?'← Splits go backwards':'Splits go forward →'} with {formData.splitFrequency}-day intervals
                </p>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <button type="submit" disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                <Save className="w-5 h-5"/> {loading?'Saving...':`Create ${activeTab==='receipt'?'Receipt':'Payment'}`}
              </button>
              <button type="button" onClick={resetForm}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">Reset</button>
            </div>
          </form>
        </div>
      )}

      {/* ── CONTRA FORM ── */}
      {activeTab==='contra' && (
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Create Contra Voucher</h2>
          <form onSubmit={handleSubmit} data-voucher-form className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Voucher Date *</label>
                <input type="date" required value={formData.voucherDate} onChange={e=>setFormData({...formData,voucherDate:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"/>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount *</label>
                <input type="number" required step="0.01" value={formData.totalAmount} onChange={e=>setFormData({...formData,totalAmount:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="0.00"/>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From Account *</label>
                <select value={formData.fromAccountType} onChange={e=>setFormData({...formData,fromAccountType:e.target.value,fromAccountId:''})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="Cash">Cash</option><option value="Bank">Bank</option>
                </select>
              </div>
              {formData.fromAccountType==='Bank' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Bank Account *</label>
                  <select required value={formData.fromAccountId} onChange={e=>setFormData({...formData,fromAccountId:e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Select Account --</option>
                    {bankAccounts.map(a=><option key={a._id} value={a._id}>{a.accountName} - {a.accountNumber}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Account *</label>
                <select value={formData.toAccountType} onChange={e=>setFormData({...formData,toAccountType:e.target.value,toAccountId:''})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                  <option value="Cash">Cash</option><option value="Bank">Bank</option>
                </select>
              </div>
              {formData.toAccountType==='Bank' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Bank Account *</label>
                  <select required value={formData.toAccountId} onChange={e=>setFormData({...formData,toAccountId:e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Select Account --</option>
                    {bankAccounts.map(a=><option key={a._id} value={a._id}>{a.accountName} - {a.accountNumber}</option>)}
                  </select>
                </div>
              )}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Narration</label>
                <textarea value={formData.narration} onChange={e=>setFormData({...formData,narration:e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" rows="2" placeholder="Enter narration..."/>
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <button type="submit" disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                <Save className="w-5 h-5"/> {loading?'Saving...':'Create Contra Voucher'}
              </button>
              <button type="button" onClick={resetForm}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">Reset</button>
            </div>
          </form>
        </div>
      )}

      {/* ── CASH SPLIT PREVIEW MODAL ── */}
      {showSplitPreview && splitPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 flex-shrink-0">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  <AlertCircle className="w-6 h-6 text-orange-600"/> Cash Split Preview
                </h3>
                <button onClick={()=>setShowSplitPreview(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                  <X className="w-5 h-5"/>
                </button>
              </div>
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-orange-800">Amount exceeds ₹10,000 daily cash limit. Payment will be split across multiple days for compliance.</p>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-4">
              <div className="space-y-2">
                {splitPreview.map((split,i)=>(
                  <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <span className="font-medium text-gray-800">Split {split.sequence} of {split.total}</span>
                      <span className="text-sm text-gray-600 ml-2">({split.dayName})</span>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-gray-800">₹{split.amount.toLocaleString('en-IN')}</div>
                      <div className="text-sm text-gray-600">{split.dateString}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex-shrink-0">
              <button onClick={()=>setShowSplitPreview(false)} className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Understood</button>
            </div>
          </div>
        </div>
      )}

      {/* ── JOURNAL VOUCHERS LIST ── */}
      {activeTab==='journal' && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden mb-6">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-800">Journal Vouchers ({jvPagination.totalRecords||0})</h2>
            
            {/* Filter Tabs */}
            <div className="flex gap-2 bg-gray-100 p-1 rounded-lg">
              <button onClick={() => setJvFilterType('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  jvFilterType === 'all' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}>
                All Entries
              </button>
              <button onClick={() => setJvFilterType('automatic')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1 ${
                  jvFilterType === 'automatic' ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}>
                <Zap className="w-3 h-3" /> Automatic
              </button>
              <button onClick={() => setJvFilterType('manual')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1 ${
                  jvFilterType === 'manual' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}>
                <FileText className="w-3 h-3" /> Manual
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {['Voucher No.','Date','Type','Reference','Narration','Amount','Status','Action'].map(h=>(
                    <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {jvLoading ? (
                  <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-500">Loading...</td></tr>
                ) : jvVouchers.length===0 ? (
                  <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-500">No journal vouchers yet</td></tr>
                ) : jvVouchers.map(v=>(
                  <tr key={v._id} className={`hover:bg-gray-50 ${v.isAutoGenerated ? 'bg-purple-50/30' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {v.isAutoGenerated && <Zap className="w-3.5 h-3.5 text-purple-500" title="Auto-generated" />}
                        <span className="font-medium text-blue-600">{v.voucherNumber}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        v.voucherType === 'Sales' ? 'bg-green-50 text-green-700' :
                        v.voucherType === 'Purchase' ? 'bg-blue-50 text-blue-700' :
                        v.voucherType === 'Receipt' ? 'bg-teal-50 text-teal-700' :
                        v.voucherType === 'Payment' ? 'bg-orange-50 text-orange-700' :
                        'bg-gray-50 text-gray-700'
                      }`}>
                        {v.voucherType}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {v.isAutoGenerated && v.referenceNumber ? (
                        <div className="text-xs">
                          <div className="text-gray-500">{v.referenceType}</div>
                          <div className="font-medium text-gray-700">{v.referenceNumber}</div>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-xs">Manual Entry</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">{v.narration||'—'}</td>
                    <td className="px-6 py-4 font-medium">₹{(v.totalDebit || v.totalAmount || 0).toLocaleString('en-IN',{minimumFractionDigits:2})}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${v.status==='Posted'?'bg-green-100 text-green-800':'bg-red-100 text-red-800'}`}>
                        {v.status==='Posted'&&<CheckCircle className="w-3 h-3 mr-1"/>}{v.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setJvViewModal(v)}
                          className="text-xs text-blue-500 hover:text-blue-700 border border-blue-200 px-2 py-1 rounded hover:bg-blue-50 flex items-center gap-1">
                          <Eye className="w-3 h-3" /> View
                        </button>
                        {v.status==='Posted' && !v.isAutoGenerated && (
                          <button onClick={()=>{setJvCancelModal(v._id);setJvCancelReason('');}}
                            className="text-xs text-red-500 hover:text-red-700 border border-red-200 px-2 py-1 rounded hover:bg-red-50">Cancel</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {jvPagination.totalPages>1&&(
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between text-sm text-gray-600">
              <span>Page {jvPage} of {jvPagination.totalPages}</span>
              <div className="flex gap-2">
                <button disabled={jvPage<=1} onClick={()=>loadJVVouchers(jvPage-1)} className="px-3 py-1 border rounded disabled:opacity-40 hover:bg-gray-50">Prev</button>
                <button disabled={jvPage>=jvPagination.totalPages} onClick={()=>loadJVVouchers(jvPage+1)} className="px-3 py-1 border rounded disabled:opacity-40 hover:bg-gray-50">Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── RECENT VOUCHERS (receipt/payment/contra) ── */}
      {activeTab!=='journal' && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800">Recent Vouchers</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {['Voucher No.','Date','Party','Mode','Amount','Status','Action'].map(h=>(
                    <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">Loading...</td></tr>
                ) : vouchers.length===0 ? (
                  <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">No vouchers found</td></tr>
                ) : vouchers.map(v=>(
                  <tr key={v._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{v.voucherNumber}</div>
                      {v.isCashSplit&&<span className="text-xs text-orange-600">Split {v.splitSequence}/{v.totalSplits}</span>}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{v.partyName||'-'}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{v.transactionMode}</span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-gray-900">₹{v.totalAmount?.toLocaleString('en-IN')}</td>
                    <td className="px-6 py-4 text-center">
                      {v.status==='Posted'
                        ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1"/>Posted</span>
                        : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">{v.status}</span>
                      }
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button onClick={() => setVoucherViewModal(v)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg" title="View Details">
                        <Eye className="w-4 h-4"/>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loading&&vouchers.length>0&&(
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-700">Showing {((currentPage-1)*itemsPerPage)+1} to {Math.min(currentPage*itemsPerPage,totalRecords)} of {totalRecords}</span>
                <select value={itemsPerPage} onChange={e=>handleItemsPerPageChange(Number(e.target.value))}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm">
                  <option value={10}>10 per page</option><option value={20}>20 per page</option>
                  <option value={50}>50 per page</option><option value={100}>100 per page</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={()=>handlePageChange(1)} disabled={currentPage===1} className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50">First</button>
                <button onClick={()=>handlePageChange(currentPage-1)} disabled={currentPage===1} className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50">Previous</button>
                <span className="px-4 py-1 text-sm text-gray-700">Page {currentPage} of {totalPages}</span>
                <button onClick={()=>handlePageChange(currentPage+1)} disabled={currentPage===totalPages} className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50">Next</button>
                <button onClick={()=>handlePageChange(totalPages)} disabled={currentPage===totalPages} className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50">Last</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── JV VIEW MODAL ── */}
      {jvViewModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  {jvViewModal.isAutoGenerated && <Zap className="w-4 h-4 text-purple-500" />}
                  Journal Voucher: {jvViewModal.voucherNumber}
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  {jvViewModal.isAutoGenerated ? 'Automatically generated entry' : 'Manual entry'}
                </p>
              </div>
              <button onClick={() => setJvViewModal(null)}>
                <X className="w-5 h-5 text-gray-400 hover:text-gray-600" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Header Info */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="text-xs text-gray-500">Date</label>
                  <div className="font-medium">{new Date(jvViewModal.voucherDate).toLocaleDateString('en-IN')}</div>
                </div>
                <div>
                  <label className="text-xs text-gray-500">Type</label>
                  <div className="font-medium">{jvViewModal.voucherType}</div>
                </div>
                {jvViewModal.isAutoGenerated && (
                  <>
                    <div>
                      <label className="text-xs text-gray-500">Reference Type</label>
                      <div className="font-medium">{jvViewModal.referenceType || '—'}</div>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Reference Number</label>
                      <div className="font-medium">{jvViewModal.referenceNumber || '—'}</div>
                    </div>
                  </>
                )}
                <div className="col-span-2">
                  <label className="text-xs text-gray-500">Narration</label>
                  <div className="font-medium">{jvViewModal.narration || '—'}</div>
                </div>
              </div>

              {/* Entries Table */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Journal Entries</h4>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-gray-600 text-xs">
                        <th className="px-3 py-2 text-left">Account</th>
                        <th className="px-3 py-2 text-left">Group</th>
                        <th className="px-3 py-2 text-right">Debit (₹)</th>
                        <th className="px-3 py-2 text-right">Credit (₹)</th>
                        <th className="px-3 py-2 text-left">Narration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jvViewModal.entries?.map((entry, idx) => (
                        <tr key={idx} className="border-t border-gray-100">
                          <td className="px-3 py-2 font-medium">{entry.accountName}</td>
                          <td className="px-3 py-2 text-gray-600">{entry.accountGroup || '—'}</td>
                          <td className="px-3 py-2 text-right font-medium text-blue-700">
                            {entry.debit > 0 ? `₹${entry.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-green-700">
                            {entry.credit > 0 ? `₹${entry.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                          </td>
                          <td className="px-3 py-2 text-gray-600 text-xs">{entry.narration || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                        <td colSpan={2} className="px-3 py-2 text-right">Total</td>
                        <td className="px-3 py-2 text-right text-blue-700">
                          ₹{(jvViewModal.totalDebit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3 py-2 text-right text-green-700">
                          ₹{(jvViewModal.totalCredit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Footer Info */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200 text-xs text-gray-500">
                <div>
                  Created by: <span className="font-medium text-gray-700">{jvViewModal.createdBy?.name || '—'}</span>
                </div>
                <div>
                  Status: <span className={`font-medium ${jvViewModal.status === 'Posted' ? 'text-green-600' : 'text-red-600'}`}>
                    {jvViewModal.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-end">
              <button onClick={() => setJvViewModal(null)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── JV CANCEL MODAL ── */}
      {jvCancelModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
            <h3 className="font-semibold text-gray-900 mb-3">Cancel Journal Voucher</h3>
            <textarea rows={3} placeholder="Reason for cancellation..." value={jvCancelReason}
              onChange={e=>setJvCancelReason(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-400 mb-4"/>
            <div className="flex gap-3 justify-end">
              <button onClick={()=>setJvCancelModal(null)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Close</button>
              <button onClick={handleJVCancel} className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm hover:bg-red-600">Confirm Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── RECEIPT / PAYMENT / CONTRA VIEW DETAILS MODAL ── */}
      {voucherViewModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">

            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">{voucherViewModal.voucherNumber}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    voucherViewModal.voucherType === 'Receipt' ? 'bg-green-100 text-green-800' :
                    voucherViewModal.voucherType === 'Payment' ? 'bg-orange-100 text-orange-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>{voucherViewModal.voucherType} Voucher</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    voucherViewModal.status === 'Posted' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>{voucherViewModal.status}</span>
                  {voucherViewModal.isCashSplit && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
                      Split {voucherViewModal.splitSequence}/{voucherViewModal.totalSplits}
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => setVoucherViewModal(null)} className="p-2 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500"/>
              </button>
            </div>

            <div className="p-6 space-y-5">

              {/* Key info grid */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Voucher Date</p>
                  <p className="font-semibold text-gray-900">
                    {new Date(voucherViewModal.voucherDate).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Amount</p>
                  <p className="font-bold text-xl text-gray-900">₹{Number(voucherViewModal.totalAmount).toLocaleString('en-IN')}</p>
                </div>
                {voucherViewModal.partyName && (
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Party</p>
                    <p className="font-semibold text-gray-900">{voucherViewModal.partyName}</p>
                    {voucherViewModal.partyType && <p className="text-xs text-gray-500">{voucherViewModal.partyType}</p>}
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Transaction Mode</p>
                  <p className="font-semibold text-gray-900">{voucherViewModal.transactionMode}</p>
                </div>
              </div>

              {/* Bank Account */}
              {voucherViewModal.bankAccountName && (
                <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                  <Building2 className="w-4 h-4 text-blue-600 flex-shrink-0"/>
                  <div>
                    <p className="text-xs text-blue-600">Bank Account</p>
                    <p className="font-medium text-blue-900 text-sm">{voucherViewModal.bankAccountName}</p>
                    {(() => {
                      // Look up account number from bankAccounts state
                      const acc = bankAccounts.find(a =>
                        a._id === voucherViewModal.bankAccount?.toString() ||
                        a.accountName === voucherViewModal.bankAccountName
                      );
                      return acc?.accountNumber
                        ? <p className="text-xs text-blue-700 font-mono mt-0.5">{acc.accountNumber}</p>
                        : null;
                    })()}
                  </div>
                </div>
              )}

              {/* Cheque details */}
              {voucherViewModal.chequeNumber && (
                <div className="grid grid-cols-2 gap-4 p-3 bg-yellow-50 border border-yellow-100 rounded-lg">
                  <div>
                    <p className="text-xs text-yellow-700">Cheque Number</p>
                    <p className="font-semibold text-gray-900">{voucherViewModal.chequeNumber}</p>
                  </div>
                  {voucherViewModal.chequeDate && (
                    <div>
                      <p className="text-xs text-yellow-700">Cheque Date</p>
                      <p className="font-semibold text-gray-900">
                        {new Date(voucherViewModal.chequeDate).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  )}
                  {voucherViewModal.chequeStatus && (
                    <div>
                      <p className="text-xs text-yellow-700">Cheque Status</p>
                      <p className="font-semibold text-gray-900">{voucherViewModal.chequeStatus}</p>
                    </div>
                  )}
                </div>
              )}

              {/* UPI / Reference */}
              {(voucherViewModal.upiTransactionId || voucherViewModal.referenceNumber) && (
                <div className="grid grid-cols-2 gap-4 p-3 bg-purple-50 border border-purple-100 rounded-lg">
                  {voucherViewModal.upiTransactionId && (
                    <div>
                      <p className="text-xs text-purple-600">UPI Transaction ID</p>
                      <p className="font-medium text-gray-900 text-sm break-all">{voucherViewModal.upiTransactionId}</p>
                    </div>
                  )}
                  {voucherViewModal.referenceNumber && (
                    <div>
                      <p className="text-xs text-purple-600">Reference Number</p>
                      <p className="font-medium text-gray-900 text-sm">{voucherViewModal.referenceNumber}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Contra account info */}
              {voucherViewModal.voucherType === 'Contra' && (voucherViewModal.fromAccountType || voucherViewModal.toAccountType) && (
                <div className="flex items-center gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-sm">
                  <span className="font-medium text-indigo-800">{voucherViewModal.fromAccountType || '—'}</span>
                  <span className="text-indigo-500">→</span>
                  <span className="font-medium text-indigo-800">{voucherViewModal.toAccountType || '—'}</span>
                </div>
              )}

              {/* Allocation summary */}
              {voucherViewModal.allocatedAmount > 0 && (
                <div className="p-3 bg-green-50 border border-green-100 rounded-lg text-sm">
                  <p className="text-xs text-green-600 mb-1">Allocation Summary</p>
                  <div className="flex justify-between">
                    <span className="text-gray-700">Total Amount</span>
                    <span className="font-semibold">₹{Number(voucherViewModal.totalAmount).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-700">Allocated</span>
                    <span className="font-semibold text-green-700">₹{Number(voucherViewModal.allocatedAmount).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-t border-green-200 pt-1 mt-1">
                    <span className="text-gray-700">Unallocated</span>
                    <span className={`font-semibold ${(voucherViewModal.unallocatedAmount || 0) > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                      ₹{Number(voucherViewModal.unallocatedAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}

              {/* Narration / Notes */}
              {(voucherViewModal.narration || voucherViewModal.notes) && (
                <div className="space-y-2">
                  {voucherViewModal.narration && (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-500 mb-1">Narration</p>
                      <p className="text-sm text-gray-800">{voucherViewModal.narration}</p>
                    </div>
                  )}
                  {voucherViewModal.notes && (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-500 mb-1">Notes</p>
                      <p className="text-sm text-gray-800">{voucherViewModal.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Financial Year */}
              {voucherViewModal.financialYear && (
                <div className="flex justify-between text-sm text-gray-500 border-t border-gray-100 pt-3">
                  <span>Financial Year: <span className="font-medium text-gray-700">{voucherViewModal.financialYear}</span></span>
                  {voucherViewModal.createdAt && (
                    <span>Created: <span className="font-medium text-gray-700">
                      {new Date(voucherViewModal.createdAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                    </span></span>
                  )}
                </div>
              )}

            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button onClick={() => setVoucherViewModal(null)}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium">
                Close
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

export default VoucherEntry;
