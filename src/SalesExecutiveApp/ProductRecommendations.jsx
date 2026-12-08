import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Paper, Typography, Button, TextField, Select, MenuItem,
  FormControl, InputLabel, Grid, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton, CircularProgress,
  Alert, Avatar, Tooltip, Stack, InputAdornment, Autocomplete,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Divider,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Search as SearchIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Lightbulb as LightbulbIcon,
  Store as StoreIcon,
  Inventory as InventoryIcon,
  Close as CloseIcon,
  Star as StarIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import apiService from '../services/api';
import { matchesProductSearch } from '../utils/productSearch.js';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const initials = (name = '') =>
  name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');

const PRIORITY_CFG = {
  1: { label: 'P1 · Highest', color: 'error'   },
  2: { label: 'P2 · High',    color: 'warning'  },
  3: { label: 'P3 · Medium',  color: 'default'  },
  4: { label: 'P4 · Low',     color: 'info'     },
  5: { label: 'P5 · Lowest',  color: 'default'  },
};

const STATUS_CFG = {
  Active:    { color: 'success', hex: '#1D9E75' },
  Completed: { color: 'primary', hex: '#27187E' },
  Dismissed: { color: 'default', hex: '#94A3B8' },
};

const ACTIONS = ['Introduce', 'Reorder', 'Upsell', 'Cross-sell', 'Promote'];

const EMPTY_FORM = {
  dealerId: '', productId: '', reason: '',
  priority: 3, suggestedAction: 'Introduce', validUntil: '', notes: '',
};

// ── Summary Card ──────────────────────────────────────────────────────────────
const SummaryCard = ({ icon, label, value, color, bg }) => (
  <Paper elevation={0} sx={{ flex: 1, p: 2.5, borderRadius: 3, background: bg, border: `1px solid ${color}33`, display: 'flex', alignItems: 'center', gap: 2 }}>
    <Box sx={{ width: 44, height: 44, borderRadius: 2, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>
      {icon}
    </Box>
    <Box>
      <Typography variant="h6" fontWeight={800} sx={{ color }} lineHeight={1.1}>{value}</Typography>
      <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
    </Box>
  </Paper>
);


// ── Main Component ────────────────────────────────────────────────────────────
const ProductRecommendations = () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const [recommendations, setRecommendations] = useState([]);
  const [dealers, setDealers]                 = useState([]);
  const [dealerProducts, setDealerProducts]   = useState([]);   // products for selected dealer
  const [loadingDealerProducts, setLoadingDealerProducts] = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [showModal, setShowModal]             = useState(false);
  const [editingId, setEditingId]             = useState(null);
  const [page, setPage]                       = useState(0);
  const rowsPerPage                           = 10;
  const [filters, setFilters]                 = useState({
    search: '', status: 'all', priority: 'all', action: 'all',
  });
  const [selectedDealer, setSelectedDealer]   = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [formData, setFormData]               = useState({ ...EMPTY_FORM });
  const [error, setError]                     = useState('');
  const [success, setSuccess]                 = useState('');

  // ── Load initial data ──────────────────────────────────────────────────────
  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [recsRes, dealersRes] = await Promise.all([
        apiService.getProductRecommendations(),
        apiService.getDealers({ limit: 500 }),
      ]);
      if (recsRes.success)    setRecommendations(recsRes.recommendations || []);
      if (dealersRes.success) setDealers(dealersRes.dealers || []);
    } catch (e) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  // ── Load dealer-specific products when dealer changes ─────────────────────
  const handleDealerChange = useCallback(async (dealer) => {
    setSelectedDealer(dealer);
    setSelectedProduct(null);
    setFormData(prev => ({ ...prev, dealerId: dealer?._id || '', productId: '', productIds: [] }));
    setDealerProducts([]);
    if (!dealer?._id) return;
    try {
      setLoadingDealerProducts(true);
      // Load products and existing recommendations in parallel
      const [productsRes, recsRes] = await Promise.all([
        apiService.getDealerAccessibleProducts(dealer._id, { limit: 500 }),
        apiService.getProductRecommendations({ dealerId: dealer._id, status: 'Active', limit: 500 })
      ]);
      
      const allProducts = productsRes.products || [];
      const existingRecs = recsRes.recommendations || [];
      
      // Filter out products that already have active (non-expired) recommendations
      const now = new Date();
      const activeProductIds = existingRecs
        .filter(r => !r.validUntil || new Date(r.validUntil) >= now)
        .map(r => r.product?._id || r.product);
      
      const availableProducts = allProducts.filter(p => !activeProductIds.includes(p._id));
      setDealerProducts(availableProducts);
    } catch (e) {
      toast.error('Failed to load products for this dealer');
      setDealerProducts([]);
    } finally {
      setLoadingDealerProducts(false);
    }
  }, []);

  // ── Submit form ────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.dealerId)   { toast.error('Select a dealer');  return; }
    if (!formData.reason.trim()) { toast.error('Enter a reason'); return; }

    // Support multiple products
    const productIds = formData.productIds || (formData.productId ? [formData.productId] : []);
    if (productIds.length === 0) { toast.error('Select at least one product'); return; }

    try {
      setLoading(true);
      if (editingId) {
        // Edit mode: single product
        await apiService.updateProductRecommendation(editingId, { ...formData, productId: productIds[0] });
        toast.success('Recommendation updated');
      } else {
        // Create mode: send all productIds in one request
        const res = await apiService.createProductRecommendation({ ...formData, productIds });
        toast.success(res.message || `${res.count || productIds.length} recommendation(s) created`);
      }
      setShowModal(false);
      resetForm();
      loadData();
    } catch (e) {
      toast.error(e.message || 'Failed to save recommendation');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (rec) => {
    setEditingId(rec._id);
    const dealer = dealers.find(d => d._id === rec.dealer?._id) || rec.dealer;
    setFormData({
      dealerId:        rec.dealer?._id || '',
      productId:       rec.product?._id || '',
      reason:          rec.reason || '',
      priority:        rec.priority || 3,
      suggestedAction: rec.suggestedAction || 'Introduce',
      validUntil:      rec.validUntil ? new Date(rec.validUntil).toISOString().split('T')[0] : '',
      notes:           rec.notes || '',
    });
    setSelectedDealer(dealer);
    // Load dealer products for edit
    if (dealer?._id) {
      setLoadingDealerProducts(true);
      try {
        const res = await apiService.getDealerAccessibleProducts(dealer._id, { limit: 500 });
        const prods = res.products || [];
        setDealerProducts(prods);
        setSelectedProduct(prods.find(p => p._id === rec.product?._id) || rec.product);
      } catch (e) {
        setDealerProducts([]);
      } finally {
        setLoadingDealerProducts(false);
      }
    }
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this recommendation?')) return;
    try {
      setLoading(true);
      await apiService.deleteProductRecommendation(id);
      toast.success('Deleted');
      loadData();
    } catch (e) {
      toast.error('Failed to delete');
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (id) => {
    try {
      setLoading(true);
      await apiService.completeProductRecommendation(id);
      toast.success('Marked as completed');
      loadData();
    } catch (e) {
      toast.error('Failed to complete');
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = async (id) => {
    try {
      setLoading(true);
      await apiService.dismissProductRecommendation(id);
      toast.success('Dismissed');
      loadData();
    } catch (e) {
      toast.error('Failed to dismiss');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ ...EMPTY_FORM });
    setEditingId(null);
    setSelectedDealer(null);
    setSelectedProduct(null);
    setDealerProducts([]);
  };

  // ── Filtered recommendations ───────────────────────────────────────────────
  const filtered = useMemo(() => {
    return recommendations.filter(r => {
      const q = filters.search.toLowerCase();
      const matchSearch = !q ||
        r.dealer?.name?.toLowerCase().includes(q) ||
        r.product?.itemName?.toLowerCase().includes(q) ||
        r.reason?.toLowerCase().includes(q);
      const matchStatus   = filters.status   === 'all' || r.status === filters.status;
      const matchPriority = filters.priority === 'all' || String(r.priority) === filters.priority;
      const matchAction   = filters.action   === 'all' || r.suggestedAction === filters.action;
      return matchSearch && matchStatus && matchPriority && matchAction;
    });
  }, [recommendations, filters]);

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  // Group recommendations by dealer + reason + validUntil + suggestedAction for display
  const groupedPaginated = useMemo(() => {
    const groups = [];
    const groupMap = new Map();
    
    for (const rec of paginated) {
      const dealerId = rec.dealer?._id || rec.dealer || '';
      const key = `${dealerId}|${rec.reason || ''}|${rec.validUntil || ''}|${rec.suggestedAction || ''}`;
      
      if (groupMap.has(key)) {
        groupMap.get(key).products.push(rec);
      } else {
        const group = { ...rec, products: [rec], _groupKey: key };
        groupMap.set(key, group);
        groups.push(group);
      }
    }
    return groups;
  }, [paginated]);

  // ── Summary counts ─────────────────────────────────────────────────────────
  const total     = recommendations.length;
  const active    = recommendations.filter(r => r.status === 'Active').length;
  const completed = recommendations.filter(r => r.status === 'Completed').length;
  const dismissed = recommendations.filter(r => r.status === 'Dismissed').length;


  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>

      {/* Page header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} color="primary">Product Recommendations</Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            Manage product recommendations for dealers
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadData} disabled={loading} sx={{ borderRadius: 2, fontWeight: 700 }}>
            Refresh
          </Button>
          <Button
            variant="contained" startIcon={<AddIcon />}
            onClick={() => { resetForm(); setShowModal(true); }}
            sx={{ borderRadius: 2, fontWeight: 700 }}
          >
            Add Recommendation
          </Button>
        </Stack>
      </Box>

      {/* Summary cards */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <SummaryCard icon={<LightbulbIcon />} label="Total"     value={total}     color="#27187E" bg="#ECEAFF" />
        <SummaryCard icon={<StarIcon />}      label="Active"    value={active}    color="#1D9E75" bg="#E0F5EE" />
        <SummaryCard icon={<CheckCircleIcon />} label="Completed" value={completed} color="#1976d2" bg="#E3F2FD" />
        <SummaryCard icon={<CancelIcon />}    label="Dismissed" value={dismissed} color="#94A3B8" bg="#F1F5F9" />
      </Stack>

      {/* Filter bar */}
      <Paper elevation={0} sx={{ p: 2, mb: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <FilterListIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          <Typography variant="subtitle2" fontWeight={700} color="text.secondary">Filters</Typography>
        </Box>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={4}>
            <TextField
              fullWidth size="small" placeholder="Search dealer, product, reason…"
              value={filters.search}
              onChange={e => { setFilters(p => ({ ...p, search: e.target.value })); setPage(0); }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18 }} /></InputAdornment> }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select value={filters.status} label="Status"
                onChange={e => { setFilters(p => ({ ...p, status: e.target.value })); setPage(0); }}
                sx={{ borderRadius: 2 }}>
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Completed">Completed</MenuItem>
                <MenuItem value="Dismissed">Dismissed</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Priority</InputLabel>
              <Select value={filters.priority} label="Priority"
                onChange={e => { setFilters(p => ({ ...p, priority: e.target.value })); setPage(0); }}
                sx={{ borderRadius: 2 }}>
                <MenuItem value="all">All Priority</MenuItem>
                {[1,2,3,4,5].map(n => <MenuItem key={n} value={String(n)}>P{n}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Action</InputLabel>
              <Select value={filters.action} label="Action"
                onChange={e => { setFilters(p => ({ ...p, action: e.target.value })); setPage(0); }}
                sx={{ borderRadius: 2 }}>
                <MenuItem value="all">All Actions</MenuItem>
                {ACTIONS.map(a => <MenuItem key={a} value={a}>{a}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Table */}
      <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                {['Dealer', 'Product', 'Reason', 'Action', 'Priority', 'Valid Until', 'Status', 'Actions'].map(h => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'text.secondary', py: 1.5 }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} />
                    <Typography variant="body2" color="text.secondary" mt={1}>Loading…</Typography>
                  </TableCell>
                </TableRow>
              ) : paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <LightbulbIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                    <Typography variant="body1" fontWeight={700} color="text.secondary">No recommendations found</Typography>
                    <Typography variant="body2" color="text.disabled">
                      {filters.search || filters.status !== 'all' ? 'Try adjusting your filters' : 'Click "Add Recommendation" to get started'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : groupedPaginated.map(group => {
                const rec = group; // First rec in group for shared fields
                const priCfg = PRIORITY_CFG[rec.priority] || PRIORITY_CFG[3];
                const stsCfg = STATUS_CFG[rec.status]     || STATUS_CFG.Active;
                return (
                  <TableRow key={group._groupKey} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                    {/* Dealer */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: '#ECEAFF', color: '#27187E', fontSize: 11, fontWeight: 800 }}>
                          {initials(rec.dealer?.name)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: 130 }}>{rec.dealer?.name}</Typography>
                          <Typography variant="caption" color="primary" fontWeight={600}>{rec.dealer?.code}</Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    {/* Products (grouped) */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {group.products.map(p => (
                          <Chip
                            key={p._id}
                            label={p.product?.itemName || p.productName}
                            size="small"
                            sx={{ fontSize: 11, fontWeight: 600, bgcolor: '#ECEAFF', color: '#27187E', borderRadius: 1.5, mb: 0.3 }}
                          />
                        ))}
                      </Stack>
                    </TableCell>
                    {/* Reason */}
                    <TableCell sx={{ py: 1.5, maxWidth: 160 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                        {rec.reason}
                      </Typography>
                    </TableCell>
                    {/* Action */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={rec.suggestedAction} size="small" variant="outlined"
                        sx={{ fontWeight: 700, fontSize: 11, borderColor: '#27187E', color: '#27187E' }} />
                    </TableCell>
                    {/* Priority */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={`P${rec.priority}`} size="small" color={priCfg.color} sx={{ fontWeight: 800, fontSize: 11 }} />
                    </TableCell>
                    {/* Valid Until */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="caption" color="text.secondary">{fmtDate(rec.validUntil)}</Typography>
                    </TableCell>
                    {/* Status */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={rec.status} size="small" color={stsCfg.color} sx={{ fontWeight: 700, fontSize: 11 }} />
                    </TableCell>
                    {/* Actions */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={0.5}>
                        {rec.status === 'Active' && (
                          <>
                            <Tooltip title="Edit">
                              <IconButton size="small" onClick={() => handleEdit(rec)}
                                sx={{ bgcolor: '#ECEAFF', color: '#27187E', '&:hover': { bgcolor: '#D8D5FF' } }}>
                                <EditIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Mark Completed">
                              <IconButton size="small" onClick={() => { group.products.forEach(p => handleComplete(p._id)); }}
                                sx={{ bgcolor: '#E0F5EE', color: '#1D9E75', '&:hover': { bgcolor: '#C0EBD9' } }}>
                                <CheckCircleIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Dismiss">
                              <IconButton size="small" onClick={() => { group.products.forEach(p => handleDismiss(p._id)); }}
                                sx={{ bgcolor: '#F1F5F9', color: '#94A3B8', '&:hover': { bgcolor: '#E2E8F0' } }}>
                                <CancelIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                        <Tooltip title="Delete All">
                          <IconButton size="small" onClick={() => { group.products.forEach(p => handleDelete(p._id)); }}
                            sx={{ bgcolor: '#FDEAEA', color: '#E24B4A', '&:hover': { bgcolor: '#FAD0D0' } }}>
                            <DeleteIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10]}
          sx={{ borderTop: '1px solid', borderColor: 'divider' }}
        />
      </Paper>


      {/* ── Add / Edit Dialog ── */}
      <Dialog open={showModal} onClose={() => { setShowModal(false); resetForm(); }} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, fontSize: 18, pb: 0.5 }}>
          {editingId ? 'Edit Recommendation' : 'Add Recommendation'}
          <IconButton onClick={() => { setShowModal(false); resetForm(); }} sx={{ position: 'absolute', right: 12, top: 12 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ pt: 3, pb: 2, px: 3 }}>
          <Box component="form" id="rec-form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>

            {/* Select Dealer */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Select Dealer *
              </Typography>
              <Autocomplete
                options={dealers}
                value={selectedDealer}
                onChange={(_, val) => handleDealerChange(val)}
                getOptionLabel={d => d ? `${d.name} (${d.code || ''})` : ''}
                isOptionEqualToValue={(o, v) => o._id === v._id}
                renderOption={(props, d) => (
                  <Box component="li" {...props} sx={{ gap: 1.5 }}>
                    <Avatar sx={{ width: 30, height: 30, borderRadius: 1.5, bgcolor: '#ECEAFF', color: '#27187E', fontSize: 11, fontWeight: 800 }}>
                      {initials(d.name)}
                    </Avatar>
                    <Box>
                      <Typography variant="body2" fontWeight={700}>{d.name}</Typography>
                      <Typography variant="caption" color="primary">{d.code}</Typography>
                    </Box>
                  </Box>
                )}
                renderInput={params => (
                  <TextField {...params} placeholder="Search all dealers..." size="small"
                    InputProps={{ ...params.InputProps, startAdornment: <><StoreIcon sx={{ fontSize: 18, color: 'text.secondary', mr: 0.5 }} />{params.InputProps.startAdornment}</> }}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                )}
              />
            </Box>

            {/* Select Product */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Select Products * (multiple)
              </Typography>
              {!selectedDealer ? (
                <TextField fullWidth size="small" disabled placeholder="Select a dealer first to see their permitted products"
                  InputProps={{ startAdornment: <InventoryIcon sx={{ fontSize: 18, color: 'text.disabled', mr: 1 }} /> }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#F8FAFC' } }}
                />
              ) : (
                <Autocomplete
                  multiple
                  options={dealerProducts}
                  filterOptions={(options, { inputValue }) =>
                    options.filter((product) => matchesProductSearch(product, inputValue))
                  }
                  value={selectedProduct ? (Array.isArray(selectedProduct) ? selectedProduct : [selectedProduct]) : []}
                  onChange={(_, val) => {
                    setSelectedProduct(val);
                    setFormData(prev => ({ ...prev, productId: val.length === 1 ? val[0]?._id : '', productIds: val.map(p => p._id) }));
                  }}
                  loading={loadingDealerProducts}
                  getOptionLabel={p => p ? `${p.itemName} (${p.productCode || ''})` : ''}
                  isOptionEqualToValue={(o, v) => o._id === v._id}
                  noOptionsText={loadingDealerProducts ? 'Loading products…' : 'No products found'}
                  disableCloseOnSelect
                  renderOption={(props, p, { selected }) => (
                    <Box component="li" {...props} sx={{ gap: 1 }}>
                      <Box sx={{ width: 20, height: 20, borderRadius: 1, border: '2px solid', borderColor: selected ? '#27187E' : '#CBD5E1', bgcolor: selected ? '#27187E' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', mr: 1, flexShrink: 0 }}>
                        {selected && <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: '#fff' }} />}
                      </Box>
                      <Box sx={{ flex: 1 }}>
                        <Typography variant="body2" fontWeight={700}>{p.itemName}</Typography>
                        <Typography variant="caption" color="text.secondary">{p.productCode}</Typography>
                      </Box>
                    </Box>
                  )}
                  renderTags={(value, getTagProps) =>
                    value.map((p, index) => (
                      <Chip
                        {...getTagProps({ index })}
                        key={p._id}
                        label={p.itemName}
                        size="small"
                        sx={{ borderRadius: 1.5, fontWeight: 600, fontSize: 11, bgcolor: '#ECEAFF', color: '#27187E' }}
                      />
                    ))
                  }
                  renderInput={params => (
                    <TextField {...params} placeholder={`Search products... (${dealerProducts.length} available)`} size="small"
                      InputProps={{
                        ...params.InputProps,
                        endAdornment: <>{loadingDealerProducts ? <CircularProgress size={16} /> : null}{params.InputProps.endAdornment}</>,
                      }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                  )}
                />
              )}
            </Box>

            {/* Reason */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Reason *
              </Typography>
              <TextField
                fullWidth size="small"
                placeholder="e.g., High demand product, Seasonal offer, New launch"
                value={formData.reason}
                onChange={e => setFormData(p => ({ ...p, reason: e.target.value }))}
                required
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Box>

            {/* Priority + Suggested Action (side by side) */}
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Priority *
                </Typography>
                <FormControl fullWidth size="small">
                  <Select value={formData.priority}
                    onChange={e => setFormData(p => ({ ...p, priority: Number(e.target.value) }))}
                    sx={{ borderRadius: 2 }}>
                    <MenuItem value={1}>P1 — Highest</MenuItem>
                    <MenuItem value={2}>P2 — High</MenuItem>
                    <MenuItem value={3}>P3 — Medium</MenuItem>
                    <MenuItem value={4}>P4 — Low</MenuItem>
                    <MenuItem value={5}>P5 — Lowest</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Suggested Action *
                </Typography>
                <FormControl fullWidth size="small">
                  <Select value={formData.suggestedAction}
                    onChange={e => setFormData(p => ({ ...p, suggestedAction: e.target.value }))}
                    sx={{ borderRadius: 2 }}>
                    {ACTIONS.map(a => <MenuItem key={a} value={a}>{a}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {/* Valid Until */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Valid Until
              </Typography>
              <TextField
                fullWidth size="small" type="date"
                value={formData.validUntil}
                onChange={e => setFormData(p => ({ ...p, validUntil: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Box>

            {/* Notes */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Notes
              </Typography>
              <TextField
                fullWidth size="small" multiline rows={3}
                placeholder="Add any special instructions or notes"
                value={formData.notes}
                onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Box>

          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button onClick={() => { setShowModal(false); resetForm(); }} sx={{ borderRadius: 2, fontWeight: 700 }}>
            Cancel
          </Button>
          <Button
            type="submit" form="rec-form" variant="contained"
            disabled={loading || !formData.dealerId || (!formData.productId && (!formData.productIds || formData.productIds.length === 0))}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 2, fontWeight: 700, minWidth: 120 }}
          >
            {editingId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
};

export default ProductRecommendations;
