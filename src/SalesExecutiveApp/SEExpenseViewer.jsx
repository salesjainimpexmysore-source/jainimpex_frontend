// placeholder

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box, Paper, Typography, Button, TextField, Select, MenuItem,
  FormControl, InputLabel, Grid, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton, CircularProgress,
  Alert, Avatar, Tooltip, Stack, InputAdornment, Divider,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Badge,
} from '@mui/material';
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  Receipt as ReceiptIcon,
  Visibility as ViewIcon,
  HourglassEmpty as PendingIcon,
  CheckCircleOutline as ApprovedIcon,
  CancelOutlined as RejectedIcon,
  StarHalf as PartialIcon,
  TrendingUp as TotalIcon,
  CurrencyRupee as RupeeIcon,
  Payment as PaymentIcon,
  ThumbUp as ThumbUpIcon,
  ThumbDown as ThumbDownIcon,
  PictureAsPdf as PdfIcon,
  OpenInNew as OpenIcon,
  Done as DoneIcon,
  Pending as PendingBadgeIcon,
} from '@mui/icons-material';
import api from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtCurrency = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const STATUS_CFG = {
  pending:            { color: 'warning',   hex: '#E8A020', bg: '#FEF6E3', label: 'Pending',   icon: <PendingIcon    sx={{ fontSize: 13 }} /> },
  approved:           { color: 'success',   hex: '#1D9E75', bg: '#E0F5EE', label: 'Approved',  icon: <ApprovedIcon   sx={{ fontSize: 13 }} /> },
  rejected:           { color: 'error',     hex: '#E24B4A', bg: '#FDEAEA', label: 'Rejected',  icon: <RejectedIcon   sx={{ fontSize: 13 }} /> },
  partially_approved: { color: 'secondary', hex: '#7C3AED', bg: '#EDE9FE', label: 'Partial',   icon: <PartialIcon    sx={{ fontSize: 13 }} /> },
};

const PAYMENT_CFG = {
  paid:   { color: '#1D9E75', bg: '#E0F5EE', label: 'Paid'   },
  unpaid: { color: '#E8A020', bg: '#FEF6E3', label: 'Unpaid' },
};

const initials = (name = '') =>
  name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');

// ── Summary Card ──────────────────────────────────────────────────────────────
const SummaryCard = ({ icon, label, value, color, bg, sub }) => (
  <Paper elevation={0} sx={{
    flex: 1, p: 2.5, borderRadius: 3, background: bg,
    border: `1px solid ${color}22`, display: 'flex', alignItems: 'center', gap: 2,
  }}>
    <Box sx={{ width: 48, height: 48, borderRadius: 2.5, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
      {icon}
    </Box>
    <Box>
      <Typography variant="h6" fontWeight={800} sx={{ color }} lineHeight={1.1}>{value}</Typography>
      <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
      {sub && <Typography variant="caption" display="block" sx={{ color, opacity: 0.7, fontSize: 10 }}>{sub}</Typography>}
    </Box>
  </Paper>
);

// ── Main Component ────────────────────────────────────────────────────────────
const SEExpenseViewer = () => {
  const [claims, setClaims]               = useState([]);
  const [loading, setLoading]             = useState(true);
  const [filters, setFilters]             = useState({ status: 'all', search: '', startDate: '', endDate: '' });
  const [page, setPage]                   = useState(0);
  const rowsPerPage                       = 10;

  // Approval dialog
  const [selectedClaim, setSelectedClaim]   = useState(null);
  const [approvalDialog, setApprovalDialog] = useState(false);
  const [approvalData, setApprovalData]     = useState({ status: 'approved', approvedAmount: '', remarks: '' });

  // Payment dialog
  const [paymentDialog, setPaymentDialog]   = useState(false);
  const [paymentClaim, setPaymentClaim]     = useState(null);
  const [paymentData, setPaymentData]       = useState({ transactionNo: '', paymentRemarks: '' });

  // Detail dialog
  const [detailDialog, setDetailDialog]     = useState(false);
  const [detailClaim, setDetailClaim]       = useState(null);

  // Doc viewer
  const [docDialog, setDocDialog]           = useState(false);
  const [docUrl, setDocUrl]                 = useState('');
  const [docIsImage, setDocIsImage]         = useState(true);

  const [error, setError]                   = useState('');
  const [success, setSuccess]               = useState('');
  const [actionLoading, setActionLoading]   = useState(false);

  useEffect(() => { fetchClaims(); }, [filters.status, filters.startDate, filters.endDate]);

  const fetchClaims = async () => {
    try {
      setLoading(true); setError('');
      const params = {};
      if (filters.status !== 'all') params.status = filters.status;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate)   params.endDate   = filters.endDate;
      const res = await api.get('/claims', { params });
      setClaims(res.claims || res.data || []);
      setPage(0);
    } catch (e) {
      setError('Failed to load claims');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
    setPage(0);
  };

  // ── Approval ──────────────────────────────────────────────────────────────
  const openApproval = (claim) => {
    setSelectedClaim(claim);
    setApprovalData({ status: 'approved', approvedAmount: String(claim.amount), remarks: '' });
    setApprovalDialog(true);
  };

  const submitApproval = async () => {
    try {
      setActionLoading(true); setError('');
      await api.put(`/claims/${selectedClaim._id}/approve`, {
        status:         approvalData.status,
        approvedAmount: approvalData.status !== 'rejected' ? Number(approvalData.approvedAmount) : 0,
        remarks:        approvalData.remarks,
      });
      setSuccess(`Claim ${approvalData.status === 'rejected' ? 'rejected' : 'approved'} successfully`);
      setApprovalDialog(false);
      fetchClaims();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to process claim');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Payment ───────────────────────────────────────────────────────────────
  const openPayment = (claim) => {
    setPaymentClaim(claim);
    setPaymentData({ transactionNo: '', paymentRemarks: '' });
    setPaymentDialog(true);
  };

  const submitPayment = async () => {
    try {
      setActionLoading(true); setError('');
      await api.put(`/claims/${paymentClaim._id}/payment`, {
        paymentStatus:  'paid',
        transactionNo:  paymentData.transactionNo,
        paymentRemarks: paymentData.paymentRemarks,
      });
      setSuccess('Payment marked successfully');
      setPaymentDialog(false);
      fetchClaims();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to mark payment');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Document viewer ───────────────────────────────────────────────────────
  const openDoc = (path) => {
    const url = path.startsWith('http') ? path : `http://localhost:5000${path}`;
    const isImg = /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
    setDocUrl(url);
    setDocIsImage(isImg);
    setDocDialog(true);
  };

  // ── Filtered + paginated ──────────────────────────────────────────────────
  const displayed = useMemo(() => {
    if (!filters.search) return claims;
    const q = filters.search.toLowerCase();
    return claims.filter(c =>
      (c.createdByName || c.createdBy?.name || '').toLowerCase().includes(q) ||
      (c.type?.name || '').toLowerCase().includes(q) ||
      (c.person || '').toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q)
    );
  }, [claims, filters.search]);

  const paginated = displayed.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  // ── Summary ───────────────────────────────────────────────────────────────
  const totalClaimed  = claims.reduce((s, c) => s + (c.amount || 0), 0);
  const totalApproved = claims.reduce((s, c) => s + (c.approvedAmount || 0), 0);
  const pendingCount  = claims.filter(c => c.status === 'pending').length;
  const unpaidApproved = claims.filter(c =>
    (c.status === 'approved' || c.status === 'partially_approved') && c.paymentStatus !== 'paid'
  ).length;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>

      {/* Page header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} color="primary">SE Expense Claims</Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            Review, approve and process sales executive expense claims
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchClaims} disabled={loading}
          sx={{ borderRadius: 2, fontWeight: 700 }}>
          Refresh
        </Button>
      </Box>

      {error   && <Alert severity="error"   sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Summary cards */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <SummaryCard icon={<TotalIcon />}   label="Total Claimed"    value={fmtCurrency(totalClaimed)}  color="#27187E" bg="#ECEAFF" sub={`${claims.length} claims`} />
        <SummaryCard icon={<RupeeIcon />}   label="Total Approved"   value={fmtCurrency(totalApproved)} color="#1D9E75" bg="#E0F5EE" />
        <SummaryCard icon={<PendingIcon />} label="Pending Review"   value={pendingCount}               color="#E8A020" bg="#FEF6E3" sub="needs action" />
        <SummaryCard icon={<PaymentIcon />} label="Awaiting Payment" value={unpaidApproved}             color="#7C3AED" bg="#EDE9FE" sub="approved, unpaid" />
      </Stack>

      {/* Filters */}
      <Paper elevation={0} sx={{ p: 2, mb: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <FilterIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          <Typography variant="subtitle2" fontWeight={700} color="text.secondary">Filters</Typography>
          {(filters.search || filters.status !== 'all' || filters.startDate || filters.endDate) && (
            <Button size="small" onClick={() => setFilters({ status: 'all', search: '', startDate: '', endDate: '' })}
              sx={{ ml: 'auto', fontSize: 11, fontWeight: 700 }}>
              Clear All
            </Button>
          )}
        </Box>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={4}>
            <TextField fullWidth size="small" placeholder="Search SE name, type, vendor…"
              value={filters.search} onChange={e => handleFilterChange('search', e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18 }} /></InputAdornment> }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select value={filters.status} label="Status" onChange={e => handleFilterChange('status', e.target.value)} sx={{ borderRadius: 2 }}>
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="approved">Approved</MenuItem>
                <MenuItem value="partially_approved">Partial</MenuItem>
                <MenuItem value="rejected">Rejected</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <TextField fullWidth size="small" label="From" type="date" value={filters.startDate}
              onChange={e => handleFilterChange('startDate', e.target.value)}
              InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <TextField fullWidth size="small" label="To" type="date" value={filters.endDate}
              onChange={e => handleFilterChange('endDate', e.target.value)}
              InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          </Grid>
        </Grid>
      </Paper>

      {/* Table */}
      <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                {['Sales Executive', 'Claim Type', 'Amount', 'Vendor / Date', 'Status', 'Payment', 'Bill', 'Actions'].map(h => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'text.secondary', py: 1.5, whiteSpace: 'nowrap' }}>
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
                    <Typography variant="body2" color="text.secondary" mt={1}>Loading claims…</Typography>
                  </TableCell>
                </TableRow>
              ) : paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <ReceiptIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                    <Typography variant="body1" fontWeight={700} color="text.secondary">No claims found</Typography>
                    <Typography variant="body2" color="text.disabled">
                      {filters.status !== 'all' ? `No ${filters.status} claims` : 'Claims submitted by SEs will appear here'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : paginated.map(c => {
                const cfg    = STATUS_CFG[c.status] || STATUS_CFG.pending;
                const payCfg = PAYMENT_CFG[c.paymentStatus] || PAYMENT_CFG.unpaid;
                const isApproved = c.status === 'approved' || c.status === 'partially_approved';
                const needsPayment = isApproved && c.paymentStatus !== 'paid';

                return (
                  <TableRow key={c._id} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' }, borderLeft: `3px solid ${cfg.hex}` }}>

                    {/* SE */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: '#ECEAFF', color: '#27187E', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
                          {initials(c.createdByName || c.createdBy?.name || 'SE')}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: 120 }}>
                            {c.createdByName || c.createdBy?.name || 'SE'}
                          </Typography>
                          <Typography variant="caption" color="text.disabled">{fmtDate(c.createdAt)}</Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Claim Type */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={c.type?.name || 'Claim'} size="small"
                        sx={{ bgcolor: '#ECEAFF', color: '#27187E', fontWeight: 700, fontSize: 11 }} />
                    </TableCell>

                    {/* Amount */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body1" fontWeight={800} color="primary">{fmtCurrency(c.amount)}</Typography>
                      {isApproved && c.approvedAmount > 0 && c.approvedAmount !== c.amount && (
                        <Typography variant="caption" color="success.main" fontWeight={700} display="block">
                          ✓ {fmtCurrency(c.approvedAmount)}
                        </Typography>
                      )}
                    </TableCell>

                    {/* Vendor / Date */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" fontWeight={600} noWrap sx={{ maxWidth: 130 }}>{c.person}</Typography>
                      {c.description && (
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 130, display: 'block' }}>
                          {c.description}
                        </Typography>
                      )}
                    </TableCell>

                    {/* Status */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip icon={cfg.icon} label={cfg.label} size="small" color={cfg.color}
                        sx={{ fontWeight: 700, fontSize: 11 }} />
                      {c.remarks && (
                        <Tooltip title={c.remarks}>
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 100, display: 'block', mt: 0.3, cursor: 'help' }}>
                            💬 {c.remarks}
                          </Typography>
                        </Tooltip>
                      )}
                    </TableCell>

                    {/* Payment */}
                    <TableCell sx={{ py: 1.5 }}>
                      {isApproved ? (
                        <Chip label={payCfg.label} size="small"
                          sx={{ bgcolor: payCfg.bg, color: payCfg.color, fontWeight: 700, fontSize: 11 }} />
                      ) : (
                        <Typography variant="caption" color="text.disabled">—</Typography>
                      )}
                      {c.paymentStatus === 'paid' && c.transactionNo && (
                        <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ maxWidth: 100 }}>
                          #{c.transactionNo}
                        </Typography>
                      )}
                    </TableCell>

                    {/* Bill */}
                    <TableCell sx={{ py: 1.5 }}>
                      {c.document?.path ? (
                        <Tooltip title="View Bill / Receipt">
                          <IconButton size="small" onClick={() => openDoc(c.document.path)}
                            sx={{ bgcolor: '#ECEAFF', color: '#27187E', '&:hover': { bgcolor: '#D8D5FF' } }}>
                            <ViewIcon sx={{ fontSize: 15 }} />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <Typography variant="caption" color="text.disabled">None</Typography>
                      )}
                    </TableCell>

                    {/* Actions */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap">
                        {/* View detail */}
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => { setDetailClaim(c); setDetailDialog(true); }}
                            sx={{ bgcolor: '#F1F5F9', color: '#475569', '&:hover': { bgcolor: '#E2E8F0' } }}>
                            <OpenIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>

                        {/* Approve / Reject — only for pending */}
                        {c.status === 'pending' && (
                          <>
                            <Tooltip title="Approve">
                              <IconButton size="small"
                                onClick={() => { setSelectedClaim(c); setApprovalData({ status: 'approved', approvedAmount: String(c.amount), remarks: '' }); setApprovalDialog(true); }}
                                sx={{ bgcolor: '#E0F5EE', color: '#1D9E75', '&:hover': { bgcolor: '#C0EBD9' } }}>
                                <ThumbUpIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reject">
                              <IconButton size="small"
                                onClick={() => { setSelectedClaim(c); setApprovalData({ status: 'rejected', approvedAmount: '0', remarks: '' }); setApprovalDialog(true); }}
                                sx={{ bgcolor: '#FDEAEA', color: '#E24B4A', '&:hover': { bgcolor: '#FAD0D0' } }}>
                                <ThumbDownIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}

                        {/* Mark Paid — only for approved + unpaid */}
                        {needsPayment && (
                          <Tooltip title="Mark as Paid">
                            <IconButton size="small" onClick={() => openPayment(c)}
                              sx={{ bgcolor: '#EDE9FE', color: '#7C3AED', '&:hover': { bgcolor: '#DDD6FE' } }}>
                              <DoneIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div" count={displayed.length} page={page}
          onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} rowsPerPageOptions={[10]}
          sx={{ borderTop: '1px solid', borderColor: 'divider' }}
        />
      </Paper>


      {/* ── Detail Dialog ── */}
      <Dialog open={detailDialog} onClose={() => setDetailDialog(false)} maxWidth="sm" fullWidth>
        {detailClaim && (() => {
          const cfg    = STATUS_CFG[detailClaim.status] || STATUS_CFG.pending;
          const payCfg = PAYMENT_CFG[detailClaim.paymentStatus] || PAYMENT_CFG.unpaid;
          const isApproved = detailClaim.status === 'approved' || detailClaim.status === 'partially_approved';
          return (
            <>
              <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
                Claim Details
                <IconButton onClick={() => setDetailDialog(false)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
              </DialogTitle>
              <DialogContent dividers>
                {/* Header */}
                <Paper elevation={0} sx={{ p: 2, mb: 2, borderRadius: 2, bgcolor: '#ECEAFF', border: '1px solid #27187E22' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                    <Avatar sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: '#27187E', color: '#fff', fontWeight: 800 }}>
                      {initials(detailClaim.createdByName || detailClaim.createdBy?.name || 'SE')}
                    </Avatar>
                    <Box>
                      <Typography fontWeight={800}>{detailClaim.createdByName || detailClaim.createdBy?.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{fmtDate(detailClaim.createdAt)}</Typography>
                    </Box>
                    <Box sx={{ ml: 'auto', textAlign: 'right' }}>
                      <Typography variant="h5" fontWeight={900} color="primary">{fmtCurrency(detailClaim.amount)}</Typography>
                      <Chip icon={cfg.icon} label={cfg.label} size="small" color={cfg.color} sx={{ fontWeight: 700 }} />
                    </Box>
                  </Box>
                </Paper>

                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>Claim Type</Typography>
                    <Typography fontWeight={700}>{detailClaim.type?.name || '—'}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>Vendor / Person</Typography>
                    <Typography fontWeight={700}>{detailClaim.person || '—'}</Typography>
                  </Grid>
                  {detailClaim.description && (
                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>Description</Typography>
                      <Typography>{detailClaim.description}</Typography>
                    </Grid>
                  )}
                  {isApproved && (
                    <>
                      <Grid item xs={6}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>Approved Amount</Typography>
                        <Typography fontWeight={800} color="success.main">{fmtCurrency(detailClaim.approvedAmount)}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>Payment Status</Typography>
                        <Chip label={payCfg.label} size="small" sx={{ bgcolor: payCfg.bg, color: payCfg.color, fontWeight: 700 }} />
                      </Grid>
                    </>
                  )}
                  {detailClaim.remarks && (
                    <Grid item xs={12}>
                      <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, bgcolor: '#FEF6E3', border: '1px solid #E8A02033' }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>Admin Remarks</Typography>
                        <Typography variant="body2">{detailClaim.remarks}</Typography>
                      </Paper>
                    </Grid>
                  )}
                  {detailClaim.paymentStatus === 'paid' && (
                    <>
                      {detailClaim.transactionNo && (
                        <Grid item xs={6}>
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>Transaction #</Typography>
                          <Typography fontWeight={700}>{detailClaim.transactionNo}</Typography>
                        </Grid>
                      )}
                      {detailClaim.paymentDate && (
                        <Grid item xs={6}>
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>Payment Date</Typography>
                          <Typography fontWeight={700}>{fmtDate(detailClaim.paymentDate)}</Typography>
                        </Grid>
                      )}
                    </>
                  )}
                </Grid>
              </DialogContent>
              <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
                {detailClaim.document?.path && (
                  <Button startIcon={<ViewIcon />} variant="outlined" onClick={() => openDoc(detailClaim.document.path)} sx={{ borderRadius: 2, fontWeight: 700 }}>
                    View Bill
                  </Button>
                )}
                {detailClaim.status === 'pending' && (
                  <Button startIcon={<ThumbUpIcon />} variant="contained" color="success"
                    onClick={() => { setDetailDialog(false); openApproval(detailClaim); }}
                    sx={{ borderRadius: 2, fontWeight: 700 }}>
                    Review
                  </Button>
                )}
                {(detailClaim.status === 'approved' || detailClaim.status === 'partially_approved') && detailClaim.paymentStatus !== 'paid' && (
                  <Button startIcon={<DoneIcon />} variant="contained" color="secondary"
                    onClick={() => { setDetailDialog(false); openPayment(detailClaim); }}
                    sx={{ borderRadius: 2, fontWeight: 700 }}>
                    Mark Paid
                  </Button>
                )}
                <Button onClick={() => setDetailDialog(false)} sx={{ borderRadius: 2, fontWeight: 700 }}>Close</Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>

      {/* ── Approval Dialog ── */}
      <Dialog open={approvalDialog} onClose={() => setApprovalDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          Review Claim
          <IconButton onClick={() => setApprovalDialog(false)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {selectedClaim && (
            <Paper elevation={0} sx={{ p: 2, mb: 2.5, borderRadius: 2, bgcolor: '#ECEAFF', border: '1px solid #27187E22' }}>
              <Typography fontWeight={800}>{selectedClaim.createdByName || selectedClaim.createdBy?.name}</Typography>
              <Typography variant="caption" color="text.secondary">{selectedClaim.type?.name} · {selectedClaim.person}</Typography>
              <Typography variant="h5" fontWeight={900} color="primary" mt={0.5}>{fmtCurrency(selectedClaim.amount)}</Typography>
              {selectedClaim.description && (
                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>{selectedClaim.description}</Typography>
              )}
            </Paper>
          )}

          <Typography variant="subtitle2" fontWeight={700} mb={1.5}>Decision</Typography>
          <Stack direction="row" spacing={1} mb={2.5}>
            {[
              { key: 'approved',           label: 'Approve',  color: 'success'   },
              { key: 'partially_approved', label: 'Partial',  color: 'secondary' },
              { key: 'rejected',           label: 'Reject',   color: 'error'     },
            ].map(opt => (
              <Button key={opt.key}
                variant={approvalData.status === opt.key ? 'contained' : 'outlined'}
                color={opt.color} size="small"
                onClick={() => setApprovalData(prev => ({ ...prev, status: opt.key }))}
                sx={{ borderRadius: 2, fontWeight: 700, flex: 1 }}>
                {opt.label}
              </Button>
            ))}
          </Stack>

          {approvalData.status !== 'rejected' && (
            <TextField fullWidth label="Approved Amount" type="number" size="small"
              value={approvalData.approvedAmount}
              onChange={e => setApprovalData(prev => ({ ...prev, approvedAmount: e.target.value }))}
              sx={{ mb: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
          )}

          <TextField fullWidth multiline rows={3} label="Remarks" size="small"
            placeholder={approvalData.status === 'rejected' ? 'Reason for rejection (required)' : 'Optional notes for the SE…'}
            required={approvalData.status === 'rejected'}
            value={approvalData.remarks}
            onChange={e => setApprovalData(prev => ({ ...prev, remarks: e.target.value }))}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setApprovalDialog(false)} sx={{ borderRadius: 2, fontWeight: 700 }}>Cancel</Button>
          <Button onClick={submitApproval} variant="contained"
            color={approvalData.status === 'rejected' ? 'error' : 'success'}
            disabled={(approvalData.status === 'rejected' && !approvalData.remarks) || actionLoading}
            startIcon={actionLoading ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 2, fontWeight: 700, minWidth: 120 }}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Payment Dialog ── */}
      <Dialog open={paymentDialog} onClose={() => setPaymentDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          Mark as Paid
          <IconButton onClick={() => setPaymentDialog(false)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {paymentClaim && (
            <Paper elevation={0} sx={{ p: 2, mb: 2, borderRadius: 2, bgcolor: '#EDE9FE', border: '1px solid #7C3AED22' }}>
              <Typography fontWeight={800}>{paymentClaim.createdByName || paymentClaim.createdBy?.name}</Typography>
              <Typography variant="h5" fontWeight={900} color="secondary" mt={0.5}>{fmtCurrency(paymentClaim.approvedAmount || paymentClaim.amount)}</Typography>
            </Paper>
          )}
          <TextField fullWidth size="small" label="Transaction / Reference Number"
            value={paymentData.transactionNo}
            onChange={e => setPaymentData(prev => ({ ...prev, transactionNo: e.target.value }))}
            sx={{ mb: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
          <TextField fullWidth size="small" label="Payment Remarks" multiline rows={2}
            value={paymentData.paymentRemarks}
            onChange={e => setPaymentData(prev => ({ ...prev, paymentRemarks: e.target.value }))}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setPaymentDialog(false)} sx={{ borderRadius: 2, fontWeight: 700 }}>Cancel</Button>
          <Button onClick={submitPayment} variant="contained" color="secondary"
            disabled={actionLoading}
            startIcon={actionLoading ? <CircularProgress size={16} color="inherit" /> : <DoneIcon />}
            sx={{ borderRadius: 2, fontWeight: 700 }}>
            Mark Paid
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Document Viewer ── */}
      <Dialog open={docDialog} onClose={() => setDocDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Bill / Receipt
          <Stack direction="row" spacing={1} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <Tooltip title="Open in new tab">
              <IconButton onClick={() => window.open(docUrl, '_blank')}><OpenIcon /></IconButton>
            </Tooltip>
            <IconButton onClick={() => setDocDialog(false)}><CloseIcon /></IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent>
          {docUrl && (
            docIsImage ? (
              <Box sx={{ textAlign: 'center' }}>
                <img src={docUrl} alt="Bill" style={{ maxWidth: '100%', borderRadius: 12 }} />
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <PdfIcon sx={{ fontSize: 64, color: '#E24B4A', mb: 2 }} />
                <Typography fontWeight={700} mb={2}>PDF / Document</Typography>
                <Button variant="contained" startIcon={<OpenIcon />} onClick={() => window.open(docUrl, '_blank')}
                  sx={{ borderRadius: 2, fontWeight: 700 }}>
                  Open Document
                </Button>
              </Box>
            )
          )}
        </DialogContent>
      </Dialog>

    </Box>
  );
};

export default SEExpenseViewer;
