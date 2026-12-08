import React, { useState, useEffect } from 'react';
import {
  Box, Paper, Typography, Button, TextField, Select, MenuItem,
  FormControl, InputLabel, Grid, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton, CircularProgress,
  Alert, Avatar, Tooltip, Stack, InputAdornment, Badge,
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  AccountBalance as BankIcon,
  Payments as CashIcon,
  CreditCard as CardIcon,
  Receipt as ReceiptIcon,
  TrendingUp as TrendingUpIcon,
  HourglassEmpty as PendingIcon,
  CheckCircleOutline as ApprovedIcon,
  CancelOutlined as RejectedIcon,
  NoteAdd as NoteAddIcon,
  Edit as EditIcon,
  ReceiptLong as VoucherIcon,
} from '@mui/icons-material';
import api from '../services/api';

// ── Color Palette ─────────────────────────────────────────────────────────────
const COLORS = {
  primary: '#27187E',
  success: '#1D9E75',
  warning: '#E8A020',
  error: '#E24B4A',
  purple: '#7C3AED',
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtCurrency = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const STATUS_CFG = {
  Pending: { color: 'warning', hex: COLORS.warning, gradient: 'linear-gradient(135deg, #FEF6E3 0%, #FDE9C0 100%)' },
  Approved: { color: 'success', hex: COLORS.success, gradient: 'linear-gradient(135deg, #E0F5EE 0%, #B8E8D8 100%)' },
  Rejected: { color: 'error', hex: COLORS.error, gradient: 'linear-gradient(135deg, #FDEAEA 0%, #FAD0D0 100%)' },
};

const PAYMENT_ICONS = {
  Cash: <CashIcon sx={{ fontSize: 15 }} />,
  Cheque: <ReceiptIcon sx={{ fontSize: 15 }} />,
  'Online Transfer': <BankIcon sx={{ fontSize: 15 }} />,
  UPI: <CardIcon sx={{ fontSize: 15 }} />,
  NEFT: <BankIcon sx={{ fontSize: 15 }} />,
  'Bank Transfer': <BankIcon sx={{ fontSize: 15 }} />,
};

const initials = (name = '') =>
  name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');

// ── Gradient Summary Card ─────────────────────────────────────────────────────
const SummaryCard = ({ icon, label, value, gradient, iconColor }) => (
  <Paper
    elevation={0}
    sx={{
      flex: 1,
      minWidth: 160,
      p: 2.5,
      borderRadius: 3,
      background: gradient,
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform 0.2s, box-shadow 0.2s',
      '&:hover': {
        transform: 'translateY(-2px)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
      },
      '&::after': {
        content: '""',
        position: 'absolute',
        top: -20,
        right: -20,
        width: 80,
        height: 80,
        borderRadius: '50%',
        background: `${iconColor}15`,
      },
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, position: 'relative', zIndex: 1 }}>
      <Box
        sx={{
          width: 42,
          height: 42,
          borderRadius: 2.5,
          background: `${iconColor}20`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: iconColor,
        }}
      >
        {icon}
      </Box>
      <Box>
        <Typography variant="h5" fontWeight={800} color={iconColor} lineHeight={1.2}>
          {value}
        </Typography>
        <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ letterSpacing: 0.3 }}>
          {label}
        </Typography>
      </Box>
    </Box>
  </Paper>
);

// ── Status Chip ───────────────────────────────────────────────────────────────
const StatusChip = ({ status }) => {
  const cfg = STATUS_CFG[status] || STATUS_CFG.Pending;
  return (
    <Chip
      label={status}
      size="small"
      sx={{
        fontWeight: 700,
        fontSize: 11,
        bgcolor: `${cfg.hex}18`,
        color: cfg.hex,
        border: `1px solid ${cfg.hex}40`,
        borderRadius: 1.5,
        height: 26,
      }}
    />
  );
};

// ── Collection Table Row ──────────────────────────────────────────────────────
const CollectionRow = ({ collection, onViewImage, onApprove, onReject, onCreateVoucher, onEditVoucher }) => {
  const cfg = STATUS_CFG[collection.status] || STATUS_CFG.Pending;
  const payIcon = PAYMENT_ICONS[collection.paymentMode];

  return (
    <Paper
      elevation={0}
      sx={{
        px: 3,
        py: 2,
        borderRadius: 3,
        mb: 1.5,
        border: '1px solid',
        borderColor: 'grey.100',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: `${cfg.hex}50`,
          boxShadow: `0 4px 20px ${cfg.hex}12`,
          bgcolor: '#FAFBFF',
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
        {/* Dealer Info */}
        <Box sx={{ width: { xs: '100%', md: '20%' }, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: '#ECEAFF',
                color: COLORS.primary,
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              {initials(collection.dealerName)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: 140 }}>
                {collection.dealerName}
              </Typography>
              {collection.dealerCode && (
                <Typography variant="caption" color="text.secondary" fontWeight={500}>
                  {collection.dealerCode}
                </Typography>
              )}
            </Box>
        </Box>

        {/* Amount */}
        <Box sx={{ width: { xs: '50%', md: '13%' } }}>
          <Typography variant="body1" fontWeight={800} color={COLORS.primary}>
            {fmtCurrency(collection.amount)}
          </Typography>
          <Typography variant="caption" color="text.disabled" sx={{ fontSize: 10 }}>
            {collection.collectionNumber}
          </Typography>
        </Box>

        {/* Payment Mode */}
        <Box sx={{ width: { xs: '50%', md: '12%' } }}>
          <Chip
            icon={payIcon}
            label={collection.paymentMode}
            size="small"
            sx={{
              bgcolor: '#F1F0FF',
              color: COLORS.primary,
              fontWeight: 600,
              fontSize: 11,
              height: 26,
              borderRadius: 1.5,
              '& .MuiChip-icon': { color: COLORS.primary },
            }}
          />
          {(collection.chequeNumber || collection.transactionId) && (
            <Typography variant="caption" display="block" color="text.disabled" mt={0.3} noWrap sx={{ fontSize: 10 }}>
              Ref: {collection.chequeNumber || collection.transactionId}
            </Typography>
          )}
        </Box>

        {/* SE Name + Date */}
        <Box sx={{ width: { xs: '50%', md: '17%' } }}>
          <Typography variant="body2" fontWeight={600} noWrap>
            {collection.collectedByName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {fmtDate(collection.collectionDate)}
          </Typography>
        </Box>

        {/* Status + Voucher Badge */}
        <Box sx={{ width: { xs: '50%', md: '13%' } }}>
          <StatusChip status={collection.status} />
          {collection.voucherNumber && (
            <Box
              sx={{
                mt: 0.5,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.3,
                px: 1,
                py: 0.2,
                borderRadius: 1,
                bgcolor: '#E0F5EE',
                border: '1px solid #1D9E7530',
              }}
            >
              <VoucherIcon sx={{ fontSize: 11, color: COLORS.success }} />
              <Typography variant="caption" fontWeight={700} color={COLORS.success} sx={{ fontSize: 10 }}>
                {collection.voucherNumber}
              </Typography>
            </Box>
          )}
        </Box>

        {/* Actions */}
        <Box sx={{ width: { xs: '100%', md: '25%' }, display: 'flex', gap: 0.75, flexWrap: 'wrap', justifyContent: { xs: 'flex-start', md: 'flex-end' }, alignItems: 'center' }}>
            {/* View Receipt */}
            {collection.receiptImage && (
              <Tooltip title="View Receipt" arrow>
                <IconButton
                  size="small"
                  onClick={() => onViewImage(collection.receiptImage)}
                  sx={{
                    width: 32, height: 32,
                    bgcolor: '#F1F0FF',
                    color: COLORS.primary,
                    '&:hover': { bgcolor: '#E0DEFF' },
                  }}
                >
                  <VisibilityIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}

            {/* Pending Actions: Approve + Reject */}
            {collection.status === 'Pending' && (
              <>
                <Tooltip title="Approve" arrow>
                  <IconButton
                    size="small"
                    onClick={() => onApprove(collection)}
                    sx={{
                      width: 32, height: 32,
                      bgcolor: '#E0F5EE',
                      color: COLORS.success,
                      '&:hover': { bgcolor: '#C0EBD9' },
                    }}
                  >
                    <ApproveIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Reject" arrow>
                  <IconButton
                    size="small"
                    onClick={() => onReject(collection)}
                    sx={{
                      width: 32, height: 32,
                      bgcolor: '#FDEAEA',
                      color: COLORS.error,
                      '&:hover': { bgcolor: '#FAD0D0' },
                    }}
                  >
                    <RejectIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}

            {/* Approved without voucher: Prominent buttons */}
            {collection.status === 'Approved' && !collection.voucherId && (
              <>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<NoteAddIcon sx={{ fontSize: 14 }} />}
                  onClick={() => onCreateVoucher(collection)}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    fontSize: 11,
                    borderRadius: 2,
                    px: 1.5,
                    py: 0.5,
                    bgcolor: COLORS.success,
                    boxShadow: `0 2px 8px ${COLORS.success}40`,
                    '&:hover': { bgcolor: '#178A65', boxShadow: `0 4px 12px ${COLORS.success}50` },
                  }}
                >
                  Create Voucher
                </Button>
                <Tooltip title="Edit & Create Voucher" arrow>
                  <IconButton
                    size="small"
                    onClick={() => onEditVoucher(collection)}
                    sx={{
                      width: 32, height: 32,
                      bgcolor: '#FEF6E3',
                      color: COLORS.warning,
                      border: `1px solid ${COLORS.warning}40`,
                      '&:hover': { bgcolor: '#FDE9C0' },
                    }}
                  >
                    <EditIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}
        </Box>
      </Box>
      {/* Rejection reason banner */}
      {collection.status === 'Rejected' && collection.rejectionReason && (
        <Box
          sx={{
            mt: 1.5,
            px: 2,
            py: 1,
            bgcolor: '#FEF2F2',
            borderRadius: 2,
            borderLeft: `3px solid ${COLORS.error}`,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <RejectedIcon sx={{ fontSize: 14, color: COLORS.error }} />
          <Typography variant="caption" color="error.dark" fontWeight={500}>
            {collection.rejectionReason}
          </Typography>
        </Box>
      )}
    </Paper>
  );
};


// ── Main Component ────────────────────────────────────────────────────────────
const CollectionViewer = () => {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    paymentMode: '',
    startDate: '',
    endDate: '',
    search: '',
    voucherStatus: 'all',
  });
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState('');
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  // Voucher creation state
  const [voucherDialogOpen, setVoucherDialogOpen] = useState(false);
  const [voucherMode, setVoucherMode] = useState('asis');
  const [voucherForm, setVoucherForm] = useState({});
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [bankAccounts, setBankAccounts] = useState([]);

  useEffect(() => {
    fetchCollections();
  }, [filters.status, filters.paymentMode, filters.startDate, filters.endDate]);

  useEffect(() => {
    loadBankAccounts();
  }, []);

  const loadBankAccounts = async () => {
    try {
      const res = await api.getBankAccounts();
      if (res.success) setBankAccounts(res.data || []);
    } catch (e) {
      /* non-critical */
    }
  };

  const fetchCollections = async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (filters.status !== 'all') params.status = filters.status;
      if (filters.paymentMode) params.paymentMode = filters.paymentMode;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      const res = await api.get('/collections', { params });
      setCollections(res.collections || []);
    } catch (e) {
      setError('Failed to load collections');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => setFilters(prev => ({ ...prev, [field]: value }));

  const handleViewImage = (imageUrl) => {
    setSelectedImage(imageUrl.startsWith('http') ? imageUrl : `http://localhost:5000${imageUrl}`);
    setImageDialogOpen(true);
  };

  const handleApprove = (c) => {
    setSelectedCollection(c);
    setActionType('approve');
    setActionDialogOpen(true);
  };

  const handleReject = (c) => {
    setSelectedCollection(c);
    setActionType('reject');
    setRejectionReason('');
    setActionDialogOpen(true);
  };

  const confirmAction = async () => {
    try {
      setActionLoading(true);
      setError('');
      const endpoint = actionType === 'approve'
        ? `/collections/${selectedCollection._id}/approve`
        : `/collections/${selectedCollection._id}/reject`;
      const data = actionType === 'reject' ? { reason: rejectionReason } : {};
      await api.put(endpoint, data);
      setSuccess(`Collection ${actionType}d successfully`);
      setActionDialogOpen(false);
      fetchCollections();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError(e.response?.data?.message || `Failed to ${actionType} collection`);
    } finally {
      setActionLoading(false);
    }
  };

  // ── Voucher Creation ──────────────────────────────────────────────────────
  const mapPaymentModeForVoucher = (mode) => {
    const map = { Cash: 'Cash', Cheque: 'Cheque', 'Online Transfer': 'Bank', UPI: 'UPI', NEFT: 'NEFT', 'Bank Transfer': 'Bank' };
    return map[mode] || 'Cash';
  };

  const handleCreateVoucherAsIs = (collection) => {
    setSelectedCollection(collection);
    setVoucherMode('asis');
    setVoucherForm({
      voucherDate: new Date(collection.collectionDate || Date.now()).toISOString().split('T')[0],
      transactionMode: mapPaymentModeForVoucher(collection.paymentMode),
      totalAmount: collection.amount,
      bankAccount: '',
      narration: `Collection by ${collection.collectedByName} - ${collection.collectionNumber}`,
      splitFrequency: 1,
      splitDirection: 'backward',
    });
    setVoucherDialogOpen(true);
  };

  const handleEditAndCreateVoucher = (collection) => {
    setSelectedCollection(collection);
    setVoucherMode('edit');
    setVoucherForm({
      voucherDate: new Date(collection.collectionDate || Date.now()).toISOString().split('T')[0],
      transactionMode: mapPaymentModeForVoucher(collection.paymentMode),
      totalAmount: collection.amount,
      bankAccount: '',
      narration: `Collection by ${collection.collectedByName} - ${collection.collectionNumber}`,
      splitFrequency: 1,
      splitDirection: 'backward',
    });
    setVoucherDialogOpen(true);
  };

  const confirmCreateVoucher = async () => {
    try {
      setVoucherLoading(true);
      setError('');
      const res = await api.post(`/collections/${selectedCollection._id}/create-voucher`, voucherForm);
      if (res.success) {
        setSuccess(res.message || 'Voucher created successfully');
        setVoucherDialogOpen(false);
        fetchCollections();
        setTimeout(() => setSuccess(''), 5000);
      }
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to create voucher');
    } finally {
      setVoucherLoading(false);
    }
  };

  const isCashSplitNeeded = voucherForm.transactionMode === 'Cash' && voucherForm.totalAmount > 10000;
  const splitCount = isCashSplitNeeded ? Math.ceil(voucherForm.totalAmount / 10000) : 1;

  // Client-side search + voucher status filter
  const displayed = collections.filter(c => {
    if (filters.voucherStatus === 'created' && !c.voucherId) return false;
    if (filters.voucherStatus === 'pending' && c.voucherId) return false;
    if (!filters.search) return true;
    const q = filters.search.toLowerCase();
    return (
      c.dealerName?.toLowerCase().includes(q) ||
      c.collectionNumber?.toLowerCase().includes(q) ||
      c.collectedByName?.toLowerCase().includes(q)
    );
  });

  // Summary calculations
  const totalAmount = collections.reduce((s, c) => s + (c.amount || 0), 0);
  const pendingCount = collections.filter(c => c.status === 'Pending').length;
  const approvedCount = collections.filter(c => c.status === 'Approved').length;
  const rejectedCount = collections.filter(c => c.status === 'Rejected').length;
  const awaitingVoucherCount = collections.filter(c => c.status === 'Approved' && !c.voucherId).length;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3.5 }}>
        <Box>
          <Typography
            variant="h5"
            fontWeight={800}
            sx={{ color: COLORS.primary, letterSpacing: -0.5 }}
          >
            Collection Management
          </Typography>
          <Typography variant="body2" color="text.secondary" mt={0.3}>
            Review, approve, and create vouchers for SE payment collections
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={fetchCollections}
          disabled={loading}
          sx={{
            borderRadius: 2.5,
            fontWeight: 700,
            textTransform: 'none',
            borderColor: COLORS.primary,
            color: COLORS.primary,
            '&:hover': { bgcolor: '#F1F0FF', borderColor: COLORS.primary },
          }}
        >
          Refresh
        </Button>
      </Box>

      {/* ── Alerts ───────────────────────────────────────────────────────────── */}
      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2.5 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* ── Summary Cards ────────────────────────────────────────────────────── */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3.5 }}>
        <SummaryCard
          icon={<TrendingUpIcon />}
          label="Total Collected"
          value={fmtCurrency(totalAmount)}
          gradient="linear-gradient(135deg, #ECEAFF 0%, #D8D5FF 100%)"
          iconColor={COLORS.primary}
        />
        <SummaryCard
          icon={<PendingIcon />}
          label="Pending"
          value={pendingCount}
          gradient="linear-gradient(135deg, #FEF6E3 0%, #FDE9C0 100%)"
          iconColor={COLORS.warning}
        />
        <SummaryCard
          icon={<ApprovedIcon />}
          label="Approved"
          value={approvedCount}
          gradient="linear-gradient(135deg, #E0F5EE 0%, #B8E8D8 100%)"
          iconColor={COLORS.success}
        />
        <SummaryCard
          icon={<RejectedIcon />}
          label="Rejected"
          value={rejectedCount}
          gradient="linear-gradient(135deg, #FDEAEA 0%, #FAD0D0 100%)"
          iconColor={COLORS.error}
        />
        {awaitingVoucherCount > 0 && (
          <SummaryCard
            icon={<ReceiptIcon />}
            label="Awaiting Voucher"
            value={awaitingVoucherCount}
            gradient="linear-gradient(135deg, #EDE9FE 0%, #DDD6FE 100%)"
            iconColor={COLORS.purple}
          />
        )}
      </Stack>

      {/* ── Filter Bar ───────────────────────────────────────────────────────── */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 3,
          borderRadius: 3,
          bgcolor: '#FAFBFF',
          border: '1px solid',
          borderColor: 'grey.100',
        }}
      >
        {/* Row 1: Search */}
        <TextField
          fullWidth
          size="small"
          placeholder="Search by dealer name, SE name, or collection number..."
          value={filters.search}
          onChange={e => handleFilterChange('search', e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 20, color: 'text.disabled' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            mb: 2,
            '& .MuiOutlinedInput-root': {
              borderRadius: 2.5,
              bgcolor: '#fff',
              '&:hover fieldset': { borderColor: COLORS.primary },
            },
          }}
        />

        {/* Row 2: Dropdowns + Date range */}
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={6} sm={3} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={e => handleFilterChange('status', e.target.value)}
                sx={{ borderRadius: 2, bgcolor: '#fff' }}
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="Pending">Pending</MenuItem>
                <MenuItem value="Approved">Approved</MenuItem>
                <MenuItem value="Rejected">Rejected</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel>Payment Mode</InputLabel>
              <Select
                value={filters.paymentMode}
                label="Payment Mode"
                onChange={e => handleFilterChange('paymentMode', e.target.value)}
                sx={{ borderRadius: 2, bgcolor: '#fff' }}
              >
                <MenuItem value="">All Modes</MenuItem>
                <MenuItem value="Cash">Cash</MenuItem>
                <MenuItem value="Cheque">Cheque</MenuItem>
                <MenuItem value="Online Transfer">Online Transfer</MenuItem>
                <MenuItem value="UPI">UPI</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Voucher</InputLabel>
              <Select
                value={filters.voucherStatus}
                label="Voucher"
                onChange={e => handleFilterChange('voucherStatus', e.target.value)}
                sx={{ borderRadius: 2, bgcolor: '#fff' }}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="created">Voucher Created</MenuItem>
                <MenuItem value="pending">Voucher Pending</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2.5}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="From"
              value={filters.startDate}
              onChange={e => handleFilterChange('startDate', e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#fff' } }}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2.5}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="To"
              value={filters.endDate}
              onChange={e => handleFilterChange('endDate', e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#fff' } }}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* ── Table Header ─────────────────────────────────────────────────────── */}
      <Box
        sx={{
          px: 3,
          py: 1.5,
          mb: 1,
          display: { xs: 'none', md: 'flex' },
          borderRadius: 2.5,
          bgcolor: '#F8F9FC',
          gap: 2,
        }}
      >
        <Box sx={{ width: '20%' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Dealer
          </Typography>
        </Box>
        <Box sx={{ width: '13%' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Amount
          </Typography>
        </Box>
        <Box sx={{ width: '12%' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Payment
          </Typography>
        </Box>
        <Box sx={{ width: '17%' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Collected By
          </Typography>
        </Box>
        <Box sx={{ width: '13%' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Status
          </Typography>
        </Box>
        <Box sx={{ width: '25%', textAlign: 'right' }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.5} fontSize={11}>
            Actions
          </Typography>
        </Box>
      </Box>

      {/* ── Collection List ──────────────────────────────────────────────────── */}
      {loading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 10, gap: 2 }}>
          <CircularProgress size={36} sx={{ color: COLORS.primary }} />
          <Typography color="text.secondary" fontWeight={500}>Loading collections...</Typography>
        </Box>
      ) : displayed.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            p: 8,
            borderRadius: 3,
            textAlign: 'center',
            border: '1px solid',
            borderColor: 'grey.100',
            bgcolor: '#FAFBFF',
          }}
        >
          <ReceiptIcon sx={{ fontSize: 64, color: 'grey.300', mb: 2 }} />
          <Typography variant="h6" fontWeight={700} color="text.secondary">
            No collections found
          </Typography>
          <Typography variant="body2" color="text.disabled" mt={1}>
            {filters.status !== 'all'
              ? `No ${filters.status.toLowerCase()} collections match your filters`
              : 'Collections will appear here once submitted by sales executives'}
          </Typography>
        </Paper>
      ) : (
        displayed.map(c => (
          <CollectionRow
            key={c._id}
            collection={c}
            onViewImage={handleViewImage}
            onApprove={handleApprove}
            onReject={handleReject}
            onCreateVoucher={handleCreateVoucherAsIs}
            onEditVoucher={handleEditAndCreateVoucher}
          />
        ))
      )}

      {/* ── Receipt Image Dialog ─────────────────────────────────────────────── */}
      <Dialog
        open={imageDialogOpen}
        onClose={() => setImageDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, bgcolor: '#FAFBFF', borderBottom: '1px solid', borderColor: 'grey.100' }}>
          Receipt Image
          <IconButton
            onClick={() => setImageDialogOpen(false)}
            sx={{ position: 'absolute', right: 12, top: 12, color: 'text.secondary' }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          {selectedImage && (
            <Box sx={{ textAlign: 'center' }}>
              <img
                src={selectedImage}
                alt="Receipt"
                style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 12, objectFit: 'contain' }}
              />
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Approve / Reject Confirmation Dialog ─────────────────────────────── */}
      <Dialog
        open={actionDialogOpen}
        onClose={() => setActionDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
          {actionType === 'approve' ? 'Approve Collection' : 'Reject Collection'}
        </DialogTitle>
        <DialogContent>
          {selectedCollection && (
            <Paper
              elevation={0}
              sx={{
                p: 2.5,
                mb: 2.5,
                borderRadius: 2.5,
                bgcolor: actionType === 'approve' ? '#E0F5EE' : '#FDEAEA',
                border: `1px solid ${actionType === 'approve' ? COLORS.success : COLORS.error}25`,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body1" fontWeight={700}>
                    {selectedCollection.dealerName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {selectedCollection.collectionNumber}
                  </Typography>
                </Box>
                <Typography
                  variant="h5"
                  fontWeight={800}
                  color={actionType === 'approve' ? COLORS.success : COLORS.error}
                >
                  {fmtCurrency(selectedCollection.amount)}
                </Typography>
              </Box>
            </Paper>
          )}
          <Typography variant="body2" color="text.secondary" mb={2}>
            Are you sure you want to <strong>{actionType}</strong> this collection?
            {actionType === 'approve' && ' This will mark it ready for voucher creation.'}
          </Typography>
          {actionType === 'reject' && (
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Rejection Reason"
              required
              placeholder="Please provide a reason for rejection..."
              value={rejectionReason}
              onChange={e => setRejectionReason(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2.5 } }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button
            onClick={() => setActionDialogOpen(false)}
            sx={{ borderRadius: 2, fontWeight: 700, textTransform: 'none', color: 'text.secondary' }}
          >
            Cancel
          </Button>
          <Button
            onClick={confirmAction}
            variant="contained"
            disabled={(actionType === 'reject' && !rejectionReason) || actionLoading}
            startIcon={actionLoading ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{
              borderRadius: 2,
              fontWeight: 700,
              textTransform: 'none',
              minWidth: 110,
              bgcolor: actionType === 'approve' ? COLORS.success : COLORS.error,
              '&:hover': {
                bgcolor: actionType === 'approve' ? '#178A65' : '#C93D3C',
              },
            }}
          >
            {actionType === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Create Voucher Dialog ────────────────────────────────────────────── */}
      <Dialog
        open={voucherDialogOpen}
        onClose={() => setVoucherDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <VoucherIcon sx={{ color: COLORS.primary }} />
          {voucherMode === 'asis' ? 'Create Voucher' : 'Edit & Create Voucher'}
          <IconButton
            onClick={() => setVoucherDialogOpen(false)}
            sx={{ position: 'absolute', right: 12, top: 12, color: 'text.secondary' }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedCollection && (
            <Paper
              elevation={0}
              sx={{
                p: 2,
                mb: 2.5,
                borderRadius: 2.5,
                background: 'linear-gradient(135deg, #ECEAFF 0%, #F1F0FF 100%)',
                border: '1px solid #D8D5FF',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" fontWeight={700}>{selectedCollection.dealerName}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {selectedCollection.collectionNumber} &bull; Collected by {selectedCollection.collectedByName}
                  </Typography>
                </Box>
                <Typography variant="h6" fontWeight={800} color={COLORS.primary}>
                  {fmtCurrency(selectedCollection.amount)}
                </Typography>
              </Box>
            </Paper>
          )}

          {/* Cash split warning */}
          {isCashSplitNeeded && (
            <Alert
              severity="info"
              sx={{ mb: 2.5, borderRadius: 2.5, bgcolor: '#EFF6FF', border: '1px solid #BFDBFE' }}
            >
              Cash amount exceeds &#8377;10,000/day limit. Will be split into{' '}
              <strong>{splitCount} vouchers</strong> for Section 269ST compliance.
            </Alert>
          )}

          <Grid container spacing={2}>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="Voucher Date"
                type="date"
                value={voucherForm.voucherDate || ''}
                onChange={e => setVoucherForm(f => ({ ...f, voucherDate: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                disabled={voucherMode === 'asis'}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="Amount"
                type="number"
                value={voucherForm.totalAmount || ''}
                onChange={e => setVoucherForm(f => ({ ...f, totalAmount: parseFloat(e.target.value) || 0 }))}
                disabled={voucherMode === 'asis'}
                InputProps={{ startAdornment: <InputAdornment position="start">&#8377;</InputAdornment> }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Transaction Mode</InputLabel>
                <Select
                  value={voucherForm.transactionMode || 'Cash'}
                  label="Transaction Mode"
                  onChange={e => setVoucherForm(f => ({ ...f, transactionMode: e.target.value }))}
                  disabled={voucherMode === 'asis'}
                  sx={{ borderRadius: 2 }}
                >
                  <MenuItem value="Cash">Cash</MenuItem>
                  <MenuItem value="Bank">Bank</MenuItem>
                  <MenuItem value="Cheque">Cheque</MenuItem>
                  <MenuItem value="UPI">UPI</MenuItem>
                  <MenuItem value="NEFT">NEFT</MenuItem>
                  <MenuItem value="RTGS">RTGS</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small" required={voucherForm.transactionMode !== 'Cash'} error={voucherForm.transactionMode !== 'Cash' && !voucherForm.bankAccount}>
                <InputLabel>Bank Account {voucherForm.transactionMode !== 'Cash' ? '*' : ''}</InputLabel>
                <Select
                  value={voucherForm.bankAccount || ''}
                  label={`Bank Account ${voucherForm.transactionMode !== 'Cash' ? '*' : ''}`}
                  onChange={e => setVoucherForm(f => ({ ...f, bankAccount: e.target.value }))}
                  disabled={voucherForm.transactionMode === 'Cash'}
                  sx={{ borderRadius: 2 }}
                >
                  {voucherForm.transactionMode === 'Cash' && <MenuItem value="">N/A (Cash)</MenuItem>}
                  {bankAccounts.map(ba => (
                    <MenuItem key={ba._id} value={ba._id}>
                      {ba.accountName} - {ba.bankName} ({ba.accountNumber})
                    </MenuItem>
                  ))}
                </Select>
                {voucherForm.transactionMode !== 'Cash' && !voucherForm.bankAccount && (
                  <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1 }}>
                    Required for {voucherForm.transactionMode} payments
                  </Typography>
                )}
              </FormControl>
            </Grid>
            {isCashSplitNeeded && (
              <>
                <Grid item xs={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Split Direction</InputLabel>
                    <Select
                      value={voucherForm.splitDirection || 'backward'}
                      label="Split Direction"
                      onChange={e => setVoucherForm(f => ({ ...f, splitDirection: e.target.value }))}
                      sx={{ borderRadius: 2 }}
                    >
                      <MenuItem value="backward">Backward (from date)</MenuItem>
                      <MenuItem value="forward">Forward (from date)</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Split Frequency</InputLabel>
                    <Select
                      value={voucherForm.splitFrequency || 1}
                      label="Split Frequency"
                      onChange={e => setVoucherForm(f => ({ ...f, splitFrequency: parseInt(e.target.value) }))}
                      sx={{ borderRadius: 2 }}
                    >
                      <MenuItem value={1}>Every day</MenuItem>
                      <MenuItem value={2}>Every 2 days</MenuItem>
                      <MenuItem value={3}>Every 3 days</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </>
            )}
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Narration"
                multiline
                rows={2}
                value={voucherForm.narration || ''}
                onChange={e => setVoucherForm(f => ({ ...f, narration: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button
            onClick={() => setVoucherDialogOpen(false)}
            sx={{ borderRadius: 2, fontWeight: 700, textTransform: 'none', color: 'text.secondary' }}
          >
            Cancel
          </Button>
          <Button
            onClick={confirmCreateVoucher}
            variant="contained"
            disabled={voucherLoading || !voucherForm.totalAmount || (voucherForm.transactionMode !== 'Cash' && !voucherForm.bankAccount)}
            startIcon={voucherLoading ? <CircularProgress size={16} color="inherit" /> : <NoteAddIcon />}
            sx={{
              borderRadius: 2,
              fontWeight: 700,
              textTransform: 'none',
              minWidth: 150,
              bgcolor: COLORS.primary,
              boxShadow: `0 4px 12px ${COLORS.primary}30`,
              '&:hover': { bgcolor: '#1E1266' },
            }}
          >
            {voucherLoading ? 'Creating...' : 'Create Voucher'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CollectionViewer;
