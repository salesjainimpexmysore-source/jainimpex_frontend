// placeholder

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box, Paper, Typography, Button, TextField, Select, MenuItem,
  FormControl, InputLabel, Grid, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton, CircularProgress,
  Alert, Avatar, Tooltip, Stack, InputAdornment, Switch,
  FormControlLabel, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, LinearProgress, Divider,
} from '@mui/material';
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon,
  Visibility as ViewIcon, Refresh as RefreshIcon,
  Close as CloseIcon, EmojiEvents as TrophyIcon,
  TrendingUp as TrendingUpIcon, FilterList as FilterIcon,
  CurrencyRupee as RupeeIcon, ShoppingCart as OrderIcon,
  LocationOn as VisitIcon, Payments as CollectionIcon,
  CardGiftcard as IncentiveIcon, CalendarMonth as CalendarIcon,
  Calculate as CalcIcon,
} from '@mui/icons-material';
import api from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtCurrency = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const pctColor = (pct) => {
  if (pct >= 100) return '#1D9E75';
  if (pct >= 80)  return '#27187E';
  if (pct >= 50)  return '#E8A020';
  return '#E24B4A';
};

const STATUS_CFG = {
  Active:    { color: 'success', hex: '#1D9E75' },
  Completed: { color: 'primary', hex: '#27187E' },
  Cancelled: { color: 'error',   hex: '#E24B4A' },
};

const METRIC_CFG = [
  { key: 'salesAmount',      label: 'Sales Amount',    icon: <RupeeIcon />,      color: '#27187E', fmt: fmtCurrency },
  { key: 'orderCount',       label: 'Orders',          icon: <OrderIcon />,      color: '#1D9E75', fmt: (n) => `${n} orders` },
  { key: 'visitCount',       label: 'Dealer Visits',   icon: <VisitIcon />,      color: '#7C3AED', fmt: (n) => `${n} visits` },
  { key: 'collectionAmount', label: 'Collections',     icon: <CollectionIcon />, color: '#E8A020', fmt: fmtCurrency },
];

const ACHIEVEMENT_KEYS = {
  salesAmount:      { pctKey: 'salesPercentage',      achKey: 'salesAmount'      },
  orderCount:       { pctKey: 'orderPercentage',       achKey: 'orderCount'       },
  visitCount:       { pctKey: 'visitPercentage',       achKey: 'visitCount'       },
  collectionAmount: { pctKey: 'collectionPercentage',  achKey: 'collectionAmount' },
};

const initials = (name = '') =>
  name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');

const EMPTY_FORM = {
  salesExecutive: '',
  targetType: 'Monthly',
  startDate: '', endDate: '',
  targets: { salesAmount: 0, orderCount: 0, visitCount: 0, collectionAmount: 0 },
  incentive: { enabled: false, type: 'Fixed', fixedAmount: 0, percentage: 0, minAchievement: 80, slabs: [] },
  notes: '',
};

// ── Achievement Progress Row ──────────────────────────────────────────────────
const AchievementRow = ({ metric, targets, achievement }) => {
  const val = targets[metric.key];
  if (!val || val === 0) return null;
  const keys = ACHIEVEMENT_KEYS[metric.key];
  const pct  = achievement?.[keys.pctKey] || 0;
  const ach  = achievement?.[keys.achKey] || 0;
  const col  = pctColor(pct);

  return (
    <Box sx={{ mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
          <Box sx={{ color: metric.color, display: 'flex', '& svg': { fontSize: 16 } }}>{metric.icon}</Box>
          <Typography variant="caption" fontWeight={700} color="text.secondary">{metric.label}</Typography>
        </Box>
        <Typography variant="caption" fontWeight={800} sx={{ color: col }}>{pct}%</Typography>
      </Box>
      <LinearProgress
        variant="determinate" value={Math.min(pct, 100)}
        sx={{
          height: 5, borderRadius: 3,
          bgcolor: '#E2E8F0',
          '& .MuiLinearProgress-bar': { bgcolor: col, borderRadius: 3 },
        }}
      />
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.3 }}>
        <Typography variant="caption" color="text.secondary">{metric.fmt(ach)}</Typography>
        <Typography variant="caption" color="text.disabled">of {metric.fmt(val)}</Typography>
      </Box>
    </Box>
  );
};

// ── Summary Card ──────────────────────────────────────────────────────────────
const SummaryCard = ({ icon, label, value, color, bg }) => (
  <Paper elevation={0} sx={{ flex: 1, p: 2.5, borderRadius: 3, background: bg, border: `1px solid ${color}22`, display: 'flex', alignItems: 'center', gap: 2 }}>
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
const TargetManagement = () => {
  const [targets, setTargets]               = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);
  const [stats, setStats]                   = useState(null);
  const [loading, setLoading]               = useState(true);
  const [actionLoading, setActionLoading]   = useState(false);
  const [showForm, setShowForm]             = useState(false);
  const [editingId, setEditingId]           = useState(null);
  const [viewingTarget, setViewingTarget]   = useState(null);
  const [error, setError]                   = useState('');
  const [success, setSuccess]               = useState('');
  const [filters, setFilters]               = useState({ salesExecutive: '', targetType: '', status: '' });
  const [formData, setFormData]             = useState({ ...EMPTY_FORM });

  useEffect(() => { fetchAll(); }, [filters]);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.salesExecutive) params.append('salesExecutive', filters.salesExecutive);
      if (filters.targetType)     params.append('targetType', filters.targetType);
      if (filters.status)         params.append('status', filters.status);
      const [tRes, uRes, sRes] = await Promise.all([
        api.get(`/se/targets?${params}`),
        api.get('/users'),
        api.get('/se/targets/stats'),
      ]);
      setTargets(tRes.targets || []);
      const ses = (uRes.users || []).filter(u =>
        ['Sales Executive', 'sales_executive'].includes(u.role) ||
        u.role?.toLowerCase().replace(/\s+/g, '_') === 'sales_executive'
      );
      setSalesExecutives(ses);
      setStats(sRes.stats);
    } catch (e) {
      setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (editingId) {
        await api.put(`/se/targets/${editingId}`, formData);
        setSuccess('Target updated successfully');
      } else {
        await api.post('/se/targets', formData);
        setSuccess('Target created successfully');
      }
      setShowForm(false);
      resetForm();
      fetchAll();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to save target');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEdit = (target) => {
    setEditingId(target._id);
    setFormData({
      salesExecutive: target.salesExecutive?._id || target.salesExecutive,
      targetType:     target.targetType,
      startDate:      new Date(target.startDate).toISOString().split('T')[0],
      endDate:        new Date(target.endDate).toISOString().split('T')[0],
      targets:        target.targets,
      incentive:      target.incentive,
      notes:          target.notes || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id, num) => {
    if (!window.confirm(`Delete target ${num}?`)) return;
    try {
      setActionLoading(true);
      await api.delete(`/se/targets/${id}`);
      setSuccess('Target deleted');
      fetchAll();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError('Failed to delete target');
    } finally {
      setActionLoading(false);
    }
  };

  const triggerCalc = async (id) => {
    try {
      setActionLoading(true);
      await api.post(`/se/targets/${id}/calculate`);
      setSuccess('Achievement recalculated');
      fetchAll();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError('Failed to recalculate');
    } finally {
      setActionLoading(false);
    }
  };

  const resetForm = () => { setFormData({ ...EMPTY_FORM }); setEditingId(null); };

  const setTarget = (key, val) => setFormData(p => ({ ...p, targets: { ...p.targets, [key]: Number(val) } }));
  const setIncentive = (key, val) => setFormData(p => ({ ...p, incentive: { ...p.incentive, [key]: val } }));

  // Summary
  const total     = targets.length;
  const active    = targets.filter(t => t.status === 'Active').length;
  const completed = targets.filter(t => t.status === 'Completed').length;
  const avgPct    = total ? Math.round(targets.reduce((s, t) => s + (t.achievement?.overallPercentage || 0), 0) / total) : 0;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={800} color="primary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrophyIcon /> Target Management
          </Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>Set and track sales executive targets</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchAll} disabled={loading} sx={{ borderRadius: 2, fontWeight: 700 }}>Refresh</Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => { resetForm(); setShowForm(true); }} sx={{ borderRadius: 2, fontWeight: 700 }}>
            Create Target
          </Button>
        </Stack>
      </Box>

      {error   && <Alert severity="error"   sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Summary cards */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <SummaryCard icon={<TrophyIcon />}     label="Total Targets"    value={total}     color="#27187E" bg="#ECEAFF" />
        <SummaryCard icon={<TrendingUpIcon />} label="Active"           value={active}    color="#1D9E75" bg="#E0F5EE" />
        <SummaryCard icon={<CalendarIcon />}   label="Completed"        value={completed} color="#1976d2" bg="#E3F2FD" />
        <SummaryCard icon={<TrendingUpIcon />} label="Avg Achievement"  value={`${avgPct}%`} color={pctColor(avgPct)} bg={pctColor(avgPct) + '15'} />
      </Stack>

      {/* Filters */}
      <Paper elevation={0} sx={{ p: 2, mb: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <FilterIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          <Typography variant="subtitle2" fontWeight={700} color="text.secondary">Filters</Typography>
        </Box>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Sales Executive</InputLabel>
              <Select value={filters.salesExecutive} label="Sales Executive"
                onChange={e => setFilters(p => ({ ...p, salesExecutive: e.target.value }))} sx={{ borderRadius: 2 }}>
                <MenuItem value="">All SEs</MenuItem>
                {salesExecutives.map(se => <MenuItem key={se._id} value={se._id}>{se.name}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Target Type</InputLabel>
              <Select value={filters.targetType} label="Target Type"
                onChange={e => setFilters(p => ({ ...p, targetType: e.target.value }))} sx={{ borderRadius: 2 }}>
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="Daily">Daily</MenuItem>
                <MenuItem value="Weekly">Weekly</MenuItem>
                <MenuItem value="Monthly">Monthly</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select value={filters.status} label="Status"
                onChange={e => setFilters(p => ({ ...p, status: e.target.value }))} sx={{ borderRadius: 2 }}>
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Completed">Completed</MenuItem>
                <MenuItem value="Cancelled">Cancelled</MenuItem>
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
                {['Target #', 'Sales Executive', 'Type / Period', 'Metrics', 'Achievement', 'Status', 'Actions'].map(h => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'text.secondary', py: 1.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
              ) : targets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <TrophyIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                    <Typography variant="body1" fontWeight={700} color="text.secondary">No targets found</Typography>
                  </TableCell>
                </TableRow>
              ) : targets.map(t => {
                const stsCfg = STATUS_CFG[t.status] || STATUS_CFG.Active;
                const pct    = t.achievement?.overallPercentage || 0;
                const col    = pctColor(pct);
                return (
                  <TableRow key={t._id} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" fontWeight={800} color="primary">{t.targetNumber}</Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: '#ECEAFF', color: '#27187E', fontSize: 11, fontWeight: 800 }}>
                          {initials(t.salesExecutiveName)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={700} noWrap>{t.salesExecutiveName}</Typography>
                          {t.region?.name && <Typography variant="caption" color="text.secondary">{t.region.name}</Typography>}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={t.targetType} size="small" sx={{ fontWeight: 700, fontSize: 11, bgcolor: '#ECEAFF', color: '#27187E', mb: 0.5 }} />
                      <Typography variant="caption" display="block" color="text.secondary">
                        {fmtDate(t.startDate)} – {fmtDate(t.endDate)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1.5, minWidth: 160 }}>
                      {METRIC_CFG.map(m => t.targets[m.key] > 0 && (
                        <Box key={m.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                          <Box sx={{ color: m.color, display: 'flex', '& svg': { fontSize: 13 } }}>{m.icon}</Box>
                          <Typography variant="caption" color="text.secondary">{m.fmt(t.targets[m.key])}</Typography>
                        </Box>
                      ))}
                    </TableCell>
                    <TableCell sx={{ py: 1.5, minWidth: 120 }}>
                      <Typography variant="h6" fontWeight={900} sx={{ color: col, lineHeight: 1 }}>{pct}%</Typography>
                      <LinearProgress variant="determinate" value={Math.min(pct, 100)}
                        sx={{ height: 4, borderRadius: 2, mt: 0.5, bgcolor: '#E2E8F0', '& .MuiLinearProgress-bar': { bgcolor: col } }} />
                      {t.incentive?.enabled && (t.incentive?.earned || 0) > 0 && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                          <IncentiveIcon sx={{ fontSize: 12, color: '#1D9E75' }} />
                          <Typography variant="caption" color="success.main" fontWeight={700}>{fmtCurrency(t.incentive.earned)}</Typography>
                        </Box>
                      )}
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip label={t.status} size="small" color={stsCfg.color} sx={{ fontWeight: 700, fontSize: 11 }} />
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => setViewingTarget(t)}
                            sx={{ bgcolor: '#ECEAFF', color: '#27187E', '&:hover': { bgcolor: '#D8D5FF' } }}>
                            <ViewIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => handleEdit(t)}
                            sx={{ bgcolor: '#E0F5EE', color: '#1D9E75', '&:hover': { bgcolor: '#C0EBD9' } }}>
                            <EditIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Recalculate Achievement">
                          <IconButton size="small" onClick={() => triggerCalc(t._id)}
                            sx={{ bgcolor: '#EDE9FE', color: '#7C3AED', '&:hover': { bgcolor: '#DDD6FE' } }}>
                            <CalcIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" onClick={() => handleDelete(t._id, t.targetNumber)}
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
      </Paper>

      {/* ── Create / Edit Dialog ── */}
      <Dialog open={showForm} onClose={() => { setShowForm(false); resetForm(); }} maxWidth="lg" fullWidth PaperProps={{ sx: { borderRadius: 3, minHeight: '50vh' } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>
          {editingId ? 'Edit Target' : 'Create New Target'}
          <IconButton onClick={() => { setShowForm(false); resetForm(); }} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="target-form" onSubmit={handleSubmit}>
            <Grid container spacing={2.5}>
              {/* SE + Type */}
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small" required>
                  <InputLabel>Sales Executive *</InputLabel>
                  <Select value={formData.salesExecutive} label="Sales Executive *"
                    onChange={e => setFormData(p => ({ ...p, salesExecutive: e.target.value }))} sx={{ borderRadius: 2 }}>
                    <MenuItem value="">Select SE</MenuItem>
                    {salesExecutives.map(se => <MenuItem key={se._id} value={se._id}>{se.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Target Type *</InputLabel>
                  <Select value={formData.targetType} label="Target Type *"
                    onChange={e => setFormData(p => ({ ...p, targetType: e.target.value }))} sx={{ borderRadius: 2 }}>
                    <MenuItem value="Daily">Daily</MenuItem>
                    <MenuItem value="Weekly">Weekly</MenuItem>
                    <MenuItem value="Monthly">Monthly</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              {/* Dates */}
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="Start Date *" type="date" required
                  value={formData.startDate} onChange={e => setFormData(p => ({ ...p, startDate: e.target.value }))}
                  InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth size="small" label="End Date *" type="date" required
                  value={formData.endDate} onChange={e => setFormData(p => ({ ...p, endDate: e.target.value }))}
                  InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              </Grid>

              {/* Target Metrics */}
              <Grid item xs={12}>
                <Divider sx={{ mb: 1 }}><Chip label="Target Metrics" size="small" sx={{ fontWeight: 700 }} /></Divider>
              </Grid>
              {METRIC_CFG.map(m => (
                <Grid item xs={12} sm={6} key={m.key}>
                  <TextField fullWidth size="small" label={m.label} type="number"
                    value={formData.targets[m.key]}
                    onChange={e => setTarget(m.key, e.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><Box sx={{ color: m.color, display: 'flex', '& svg': { fontSize: 18 } }}>{m.icon}</Box></InputAdornment>, inputProps: { min: 0 } }}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                </Grid>
              ))}

              {/* Incentive */}
              <Grid item xs={12}>
                <Divider sx={{ mb: 1 }}><Chip label="Incentive" size="small" sx={{ fontWeight: 700 }} /></Divider>
                <FormControlLabel
                  control={<Switch checked={formData.incentive.enabled} onChange={e => setIncentive('enabled', e.target.checked)} color="success" />}
                  label={<Typography fontWeight={700}>Enable Incentive</Typography>}
                />
              </Grid>
              {formData.incentive.enabled && (
                <>
                  <Grid item xs={12} sm={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Incentive Type</InputLabel>
                      <Select value={formData.incentive.type} label="Incentive Type"
                        onChange={e => setIncentive('type', e.target.value)} sx={{ borderRadius: 2 }}>
                        <MenuItem value="Fixed">Fixed Amount</MenuItem>
                        <MenuItem value="Percentage">Percentage</MenuItem>
                        <MenuItem value="Slab">Slab Based</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  {formData.incentive.type === 'Fixed' && (
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" label="Fixed Amount (₹)" type="number"
                        value={formData.incentive.fixedAmount} onChange={e => setIncentive('fixedAmount', Number(e.target.value))}
                        InputProps={{ inputProps: { min: 0 } }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                    </Grid>
                  )}
                  {formData.incentive.type === 'Percentage' && (
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" label="Percentage (%)" type="number"
                        value={formData.incentive.percentage} onChange={e => setIncentive('percentage', Number(e.target.value))}
                        InputProps={{ inputProps: { min: 0, max: 100, step: 0.1 } }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                    </Grid>
                  )}
                  <Grid item xs={12} sm={4}>
                    <TextField fullWidth size="small" label="Min Achievement (%)" type="number"
                      value={formData.incentive.minAchievement} onChange={e => setIncentive('minAchievement', Number(e.target.value))}
                      InputProps={{ inputProps: { min: 0, max: 100 } }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                  </Grid>
                </>
              )}

              {/* Notes */}
              <Grid item xs={12}>
                <TextField fullWidth size="small" label="Notes" multiline rows={2}
                  value={formData.notes} onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button onClick={() => { setShowForm(false); resetForm(); }} sx={{ borderRadius: 2, fontWeight: 700 }}>Cancel</Button>
          <Button type="submit" form="target-form" variant="contained"
            disabled={actionLoading || !formData.salesExecutive}
            startIcon={actionLoading ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 2, fontWeight: 700, minWidth: 120 }}>
            {editingId ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── View Details Dialog ── */}
      <Dialog open={!!viewingTarget} onClose={() => setViewingTarget(null)} maxWidth="lg" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        {viewingTarget && (
          <>
            <DialogTitle sx={{ fontWeight: 800 }}>
              Target Details
              <IconButton onClick={() => setViewingTarget(null)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
              {/* Header info */}
              <Paper elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 3, bgcolor: '#ECEAFF', border: '1px solid #27187E22' }}>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} sm={6}>
                    <Typography variant="h6" fontWeight={800} color="primary">{viewingTarget.targetNumber}</Typography>
                    <Typography variant="body2" color="text.secondary">{viewingTarget.salesExecutiveName}</Typography>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Chip label={viewingTarget.targetType} sx={{ fontWeight: 700, bgcolor: '#27187E', color: '#fff' }} />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Chip label={viewingTarget.status} color={STATUS_CFG[viewingTarget.status]?.color || 'default'} sx={{ fontWeight: 700 }} />
                  </Grid>
                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Typography variant="body2" color="text.secondary">
                        {fmtDate(viewingTarget.startDate)} — {fmtDate(viewingTarget.endDate)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>

              {/* Overall achievement */}
              <Paper elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider', textAlign: 'center' }}>
                <Typography variant="subtitle2" fontWeight={700} color="text.secondary" mb={1}>Overall Achievement</Typography>
                <Typography variant="h2" fontWeight={900} sx={{ color: pctColor(viewingTarget.achievement?.overallPercentage || 0) }}>
                  {viewingTarget.achievement?.overallPercentage || 0}%
                </Typography>
                <LinearProgress variant="determinate" value={Math.min(viewingTarget.achievement?.overallPercentage || 0, 100)}
                  sx={{ height: 8, borderRadius: 4, mt: 1.5, bgcolor: '#E2E8F0',
                    '& .MuiLinearProgress-bar': { bgcolor: pctColor(viewingTarget.achievement?.overallPercentage || 0), borderRadius: 4 } }} />
              </Paper>

              {/* Metric breakdown */}
              <Typography variant="subtitle2" fontWeight={700} mb={1.5}>Metric Breakdown</Typography>
              <Grid container spacing={2} sx={{ mb: 2.5 }}>
                {METRIC_CFG.map(m => viewingTarget.targets[m.key] > 0 && (
                  <Grid item xs={12} sm={6} key={m.key}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                      <AchievementRow metric={m} targets={viewingTarget.targets} achievement={viewingTarget.achievement} />
                    </Paper>
                  </Grid>
                ))}
              </Grid>

              {/* Incentive */}
              {viewingTarget.incentive?.enabled && (
                <Paper elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 3, bgcolor: '#E0F5EE', border: '1px solid #1D9E7522' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                    <IncentiveIcon sx={{ color: '#1D9E75' }} />
                    <Typography variant="subtitle1" fontWeight={800} color="success.main">Incentive Details</Typography>
                  </Box>
                  <Grid container spacing={2}>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>Type</Typography>
                      <Typography variant="body2" fontWeight={700}>{viewingTarget.incentive.type}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>Min Achievement</Typography>
                      <Typography variant="body2" fontWeight={700}>{viewingTarget.incentive.minAchievement}%</Typography>
                    </Grid>
                    {viewingTarget.incentive.type === 'Fixed' && (
                      <Grid item xs={6} sm={3}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>Fixed Amount</Typography>
                        <Typography variant="body2" fontWeight={700}>{fmtCurrency(viewingTarget.incentive.fixedAmount)}</Typography>
                      </Grid>
                    )}
                    {viewingTarget.incentive.type === 'Percentage' && (
                      <Grid item xs={6} sm={3}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>Percentage</Typography>
                        <Typography variant="body2" fontWeight={700}>{viewingTarget.incentive.percentage}%</Typography>
                      </Grid>
                    )}
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>Earned</Typography>
                      <Typography variant="h6" fontWeight={900} color="success.main">{fmtCurrency(viewingTarget.incentive.earned || 0)}</Typography>
                    </Grid>
                  </Grid>
                </Paper>
              )}

              {/* Notes */}
              {viewingTarget.notes && (
                <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" fontWeight={700} color="text.secondary">Notes</Typography>
                  <Typography variant="body2" mt={0.5}>{viewingTarget.notes}</Typography>
                </Paper>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
              <Button onClick={() => triggerCalc(viewingTarget._id)} startIcon={<CalcIcon />} variant="outlined" sx={{ borderRadius: 2, fontWeight: 700 }}>
                Recalculate
              </Button>
              <Button onClick={() => setViewingTarget(null)} variant="contained" sx={{ borderRadius: 2, fontWeight: 700 }}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default TargetManagement;
