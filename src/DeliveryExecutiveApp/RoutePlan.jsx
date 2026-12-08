import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Grid,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  CircularProgress,
  Alert,
  Paper,
  Pagination,
  Stack,
  Tooltip
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Route as RouteIcon,
  Map as MapIcon
} from '@mui/icons-material';
import apiService from '../services/api';
import { GOOGLE_MAPS_API_KEY, MAPS_URLS, mapsHelpers } from '../config/maps.config';
import useSelectedCompany from './hooks/useSelectedCompany';
import { DePageHeader, DeStatCard, DeAlert, DeButton } from './components/de-ui';
import { Route, MapPin, Truck } from 'lucide-react';

const RoutePlan = () => {
  const { company, withCompany } = useSelectedCompany();
  const [routePlans, setRoutePlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    deliveryExecutive: '',
    status: '',
    startDate: '',
    endDate: ''
  });
  const [selectedRoutePlan, setSelectedRoutePlan] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [mapDialogOpen, setMapDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    itemsPerPage: 20
  });
  const [executives, setExecutives] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [newRoutePlan, setNewRoutePlan] = useState({
    deliveryExecutive: '',
    date: new Date().toISOString().split('T')[0],
    assignmentIds: [],
    optimize: true
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchRoutePlans();
    fetchExecutives();
  }, [filters, pagination.page, company]);

  useEffect(() => {
    if (newRoutePlan.deliveryExecutive && newRoutePlan.date) {
      fetchAssignmentsForExecutive();
    }
  }, [newRoutePlan.deliveryExecutive, newRoutePlan.date, company]);

  const fetchRoutePlans = async () => {
    try {
      setLoading(true);
      setError('');
      const params = withCompany({
        page: pagination.page,
        limit: pagination.itemsPerPage,
        ...(filters.deliveryExecutive && { deliveryExecutive: filters.deliveryExecutive }),
        ...(filters.status && { status: filters.status }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      });

      const response = await apiService.axios.get('/de/route-plan/all', { params });
      
      if (response?.success) {
        setRoutePlans(response.data || []);
        setPagination(prev => ({
          ...prev,
          pages: response.pagination?.pages || 1,
          total: response.pagination?.total || 0
        }));
      }
    } catch (error) {
      console.error('Error fetching route plans:', error);
      setError('Failed to load route plans');
    } finally {
      setLoading(false);
    }
  };

  const fetchExecutives = async () => {
    try {
      const response = await apiService.axios.get('/de/assignments/executives');
      if (response?.success) {
        setExecutives(response.data || []);
      }
    } catch (error) {
      console.error('Error fetching executives:', error);
    }
  };

  const fetchAssignmentsForExecutive = async () => {
    try {
      const response = await apiService.axios.get('/de/assignments/all', {
        params: withCompany({
          deliveryExecutive: newRoutePlan.deliveryExecutive,
          date: newRoutePlan.date,
          status: 'assigned',
        }),
      });
      if (response?.success) {
        setAssignments(response.data || []);
      }
    } catch (error) {
      console.error('Error fetching assignments:', error);
      setAssignments([]);
    }
  };

  const handleCreateRoutePlan = async () => {
    if (!newRoutePlan.deliveryExecutive || !newRoutePlan.date || newRoutePlan.assignmentIds.length === 0) {
      setError('Please select executive, date, and at least one assignment');
      return;
    }

    try {
      setCreating(true);
      setError('');
      const response = await apiService.axios.post('/de/route-plan/create', withCompany(newRoutePlan));
      
      if (response?.success) {
        setSuccess('Route plan created successfully!');
        setCreateDialogOpen(false);
        setNewRoutePlan({
          deliveryExecutive: '',
          date: new Date().toISOString().split('T')[0],
          assignmentIds: [],
          optimize: true
        });
        fetchRoutePlans();
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (error) {
      console.error('Error creating route plan:', error);
      setError(error.response?.data?.message || 'Failed to create route plan');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAssignment = (assignmentId) => {
    setNewRoutePlan(prev => ({
      ...prev,
      assignmentIds: prev.assignmentIds.includes(assignmentId)
        ? prev.assignmentIds.filter(id => id !== assignmentId)
        : [...prev.assignmentIds, assignmentId]
    }));
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleViewDetails = (routePlan) => {
    setSelectedRoutePlan(routePlan);
    setDetailDialogOpen(true);
  };

  const handleViewOnMap = (routePlan) => {
    setSelectedRoutePlan(routePlan);
    setMapDialogOpen(true);
  };

  const getRouteMapUrl = (routePlan) => {
    if (!routePlan?.optimizedRoute || routePlan.optimizedRoute.length === 0) {
      return null;
    }

    // Get all stops with GPS coordinates
    const stops = routePlan.optimizedRoute
      .filter(stop => {
        const lat = stop.delivery?.deliveryLocation?.latitude || stop.delivery?.salesOrder?.deliveryLatitude;
        const lng = stop.delivery?.deliveryLocation?.longitude || stop.delivery?.salesOrder?.deliveryLongitude;
        return lat && lng;
      })
      .map(stop => {
        const lat = stop.delivery?.deliveryLocation?.latitude || stop.delivery?.salesOrder?.deliveryLatitude;
        const lng = stop.delivery?.deliveryLocation?.longitude || stop.delivery?.salesOrder?.deliveryLongitude;
        return `${lat},${lng}`;
      });

    if (stops.length === 0) return null;

    // Create Google Maps URL with multiple waypoints
    const origin = stops[0];
    const destination = stops[stops.length - 1];
    const waypoints = stops.slice(1, -1).join('|');

    let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
    if (waypoints) {
      url += `&waypoints=${waypoints}`;
    }
    url += '&travelmode=driving';

    return url;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'completed':
        return 'info';
      case 'draft':
        return 'default';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatDateTime = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const activeRoutes = routePlans.filter((r) => r.status === 'active').length;

  return (
    <div className="w-full">
      <DePageHeader
        title="Route Plan"
        subtitle="Plan and optimize delivery routes for executives"
        icon={Route}
        onRefresh={fetchRoutePlans}
        loading={loading}
        actions={
          <DeButton variant="primary" onClick={() => setCreateDialogOpen(true)}>
            Create route
          </DeButton>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <DeStatCard label="Total plans" value={pagination.total || routePlans.length} icon={MapPin} tone="blue" />
        <DeStatCard label="Active" value={activeRoutes} tone="green" />
        <DeStatCard label="Executives" value={executives.length} icon={Truck} tone="orange" />
      </div>

      <DeAlert type="error" message={error} onClose={() => setError('')} />
      <DeAlert type="success" message={success} onClose={() => setSuccess('')} />

      <Box sx={{ p: 0 }}>

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="Start Date"
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="End Date"
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status}
                  label="Status"
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="draft">Draft</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                label="Delivery Executive ID"
                value={filters.deliveryExecutive}
                onChange={(e) => handleFilterChange('deliveryExecutive', e.target.value)}
                placeholder="Filter by executive ID"
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Route Plans Table */}
      <Card>
        <CardContent>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress />
            </Box>
          ) : routePlans.length === 0 ? (
            <Box sx={{ textAlign: 'center', p: 4 }}>
              <RouteIcon sx={{ fontSize: 64, color: '#9ca3af', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                No route plans found
              </Typography>
            </Box>
          ) : (
            <>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Executive</TableCell>
                      <TableCell>Deliveries</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Start Time</TableCell>
                      <TableCell>End Time</TableCell>
                      <TableCell>Distance (km)</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {routePlans.map((plan) => (
                      <TableRow key={plan._id}>
                        <TableCell>{formatDate(plan.date)}</TableCell>
                        <TableCell>
                          {plan.deliveryExecutive?.name || 'N/A'}
                        </TableCell>
                        <TableCell>{plan.deliveries?.length || 0}</TableCell>
                        <TableCell>
                          <Chip
                            label={plan.status}
                            color={getStatusColor(plan.status)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{formatDateTime(plan.startTime)}</TableCell>
                        <TableCell>{formatDateTime(plan.endTime)}</TableCell>
                        <TableCell>{plan.totalDistance || 0}</TableCell>
                        <TableCell>
                          <Tooltip title="View Details">
                            <IconButton
                              size="small"
                              onClick={() => handleViewDetails(plan)}
                              color="primary"
                            >
                              <VisibilityIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="View on Map">
                            <IconButton
                              size="small"
                              onClick={() => handleViewOnMap(plan)}
                              color="success"
                              disabled={!plan.optimizedRoute || plan.optimizedRoute.length === 0}
                            >
                              <MapIcon />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                  <Stack spacing={2}>
                    <Pagination
                      count={pagination.pages}
                      page={pagination.page}
                      onChange={(e, page) => setPagination(prev => ({ ...prev, page }))}
                      color="primary"
                    />
                  </Stack>
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog
        open={detailDialogOpen}
        onClose={() => setDetailDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Route Plan Details
          <IconButton
            onClick={() => setDetailDialogOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedRoutePlan && (
            <Box>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="text.secondary">Date</Typography>
                  <Typography variant="body1">{formatDate(selectedRoutePlan.date)}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="text.secondary">Executive</Typography>
                  <Typography variant="body1">
                    {selectedRoutePlan.deliveryExecutive?.name || 'N/A'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="text.secondary">Status</Typography>
                  <Chip
                    label={selectedRoutePlan.status}
                    color={getStatusColor(selectedRoutePlan.status)}
                    size="small"
                  />
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2" color="text.secondary">Total Distance</Typography>
                  <Typography variant="body1">{selectedRoutePlan.totalDistance || 0} km</Typography>
                </Grid>
              </Grid>

              <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Optimized Route</Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Sequence</TableCell>
                      <TableCell>Order Number</TableCell>
                      <TableCell>Dealer</TableCell>
                      <TableCell>Distance (km)</TableCell>
                      <TableCell>Est. Time (min)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(selectedRoutePlan.optimizedRoute?.length > 0
                      ? selectedRoutePlan.optimizedRoute
                      : (selectedRoutePlan.deliveries || []).map((d, i) => ({ sequence: i + 1, delivery: d, distance: 0, estimatedTime: 0 }))
                    ).map((stop, index) => (
                      <TableRow key={index}>
                        <TableCell>{stop.sequence || index + 1}</TableCell>
                        <TableCell>
                          {stop.delivery?.salesOrder?.orderNumber || stop.delivery?.orderNumber || 'N/A'}
                        </TableCell>
                        <TableCell>
                          {stop.delivery?.salesOrder?.dealerName || stop.delivery?.salesOrder?.dealer?.name || stop.delivery?.dealer?.name || 'N/A'}
                        </TableCell>
                        <TableCell>{stop.distance ? stop.distance.toFixed(2) : '—'}</TableCell>
                        <TableCell>{stop.estimatedTime || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Create Route Plan Dialog */}
      <Dialog
        open={createDialogOpen}
        onClose={() => !creating && setCreateDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Create Route Plan
          <IconButton
            onClick={() => setCreateDialogOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
            disabled={creating}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth required>
                <InputLabel>Delivery Executive</InputLabel>
                <Select
                  value={newRoutePlan.deliveryExecutive}
                  label="Delivery Executive"
                  onChange={(e) => setNewRoutePlan(prev => ({ ...prev, deliveryExecutive: e.target.value, assignmentIds: [] }))}
                  disabled={creating}
                >
                  {executives.map((exec) => (
                    <MenuItem key={exec._id} value={exec._id}>
                      {exec.name} ({exec.assignedOrders} orders)
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                required
                label="Date"
                type="date"
                value={newRoutePlan.date}
                onChange={(e) => setNewRoutePlan(prev => ({ ...prev, date: e.target.value, assignmentIds: [] }))}
                InputLabelProps={{ shrink: true }}
                disabled={creating}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl component="fieldset">
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Optimize Route (uses GPS coordinates)
                </Typography>
                <Select
                  value={newRoutePlan.optimize}
                  onChange={(e) => setNewRoutePlan(prev => ({ ...prev, optimize: e.target.value }))}
                  disabled={creating}
                  size="small"
                >
                  <MenuItem value={true}>Yes - Optimize by nearest location</MenuItem>
                  <MenuItem value={false}>No - Use assignment sequence</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Select Assignments ({newRoutePlan.assignmentIds.length} selected)
              </Typography>
              {assignments.length === 0 ? (
                <Alert severity="info">
                  {newRoutePlan.deliveryExecutive && newRoutePlan.date
                    ? 'No assignments found for this executive on this date'
                    : 'Please select executive and date first'}
                </Alert>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 300 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          <input
                            type="checkbox"
                            checked={newRoutePlan.assignmentIds.length === assignments.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setNewRoutePlan(prev => ({ ...prev, assignmentIds: assignments.map(a => a._id) }));
                              } else {
                                setNewRoutePlan(prev => ({ ...prev, assignmentIds: [] }));
                              }
                            }}
                            disabled={creating}
                          />
                        </TableCell>
                        <TableCell>Order Number</TableCell>
                        <TableCell>Dealer</TableCell>
                        <TableCell>Amount</TableCell>
                        <TableCell>GPS</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {assignments.map((assignment) => (
                        <TableRow key={assignment._id} hover>
                          <TableCell padding="checkbox">
                            <input
                              type="checkbox"
                              checked={newRoutePlan.assignmentIds.includes(assignment._id)}
                              onChange={() => handleToggleAssignment(assignment._id)}
                              disabled={creating}
                            />
                          </TableCell>
                          <TableCell>{assignment.salesOrder?.orderNumber || 'N/A'}</TableCell>
                          <TableCell>{assignment.dealer?.name || assignment.salesOrder?.dealerName || 'N/A'}</TableCell>
                          <TableCell>₹{assignment.salesOrder?.totalAmount || 0}</TableCell>
                          <TableCell>
                            {assignment.deliveryLocation?.latitude || assignment.salesOrder?.deliveryLatitude ? (
                              <Chip label="Yes" size="small" color="success" />
                            ) : (
                              <Chip label="No" size="small" color="default" />
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)} disabled={creating}>
            Cancel
          </Button>
          <Button
            onClick={handleCreateRoutePlan}
            variant="contained"
            disabled={creating || !newRoutePlan.deliveryExecutive || !newRoutePlan.date || newRoutePlan.assignmentIds.length === 0}
            sx={{ bgcolor: '#EF7F1B', '&:hover': { bgcolor: '#d66f15' } }}
          >
            {creating ? <CircularProgress size={24} /> : 'Create Route Plan'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Map View Dialog */}
      <Dialog
        open={mapDialogOpen}
        onClose={() => setMapDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          Route Map View
          <IconButton
            onClick={() => setMapDialogOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedRoutePlan && (
            <Box>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body1" sx={{ mb: 1 }}>
                  <strong>Executive:</strong> {selectedRoutePlan.deliveryExecutive?.name || 'N/A'}
                </Typography>
                <Typography variant="body1" sx={{ mb: 1 }}>
                  <strong>Date:</strong> {formatDate(selectedRoutePlan.date)}
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  <strong>Total Stops:</strong> {selectedRoutePlan.optimizedRoute?.length || 0}
                </Typography>
              </Box>

              {selectedRoutePlan.optimizedRoute && selectedRoutePlan.optimizedRoute.length > 0 ? (
                <>
                  {/* Route Stops List */}
                  <Paper variant="outlined" sx={{ mb: 2, maxHeight: 300, overflow: 'auto' }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Stop</TableCell>
                          <TableCell>Order</TableCell>
                          <TableCell>Dealer</TableCell>
                          <TableCell>Address</TableCell>
                          <TableCell>GPS</TableCell>
                          <TableCell>Action</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {selectedRoutePlan.optimizedRoute.map((stop, index) => {
                          const lat = stop.delivery?.deliveryLocation?.latitude || stop.delivery?.salesOrder?.deliveryLatitude;
                          const lng = stop.delivery?.deliveryLocation?.longitude || stop.delivery?.salesOrder?.deliveryLongitude;
                          const hasGPS = lat && lng;
                          
                          return (
                            <TableRow key={index}>
                              <TableCell>
                                <Chip label={stop.sequence} size="small" color="primary" />
                              </TableCell>
                              <TableCell>
                                #{stop.delivery?.salesOrder?.orderNumber || 'N/A'}
                              </TableCell>
                              <TableCell>
                                {stop.delivery?.dealer?.name || stop.delivery?.salesOrder?.dealerName || 'N/A'}
                              </TableCell>
                              <TableCell>
                                {stop.delivery?.deliveryLocation?.address || stop.delivery?.dealer?.address || 'N/A'}
                              </TableCell>
                              <TableCell>
                                {hasGPS ? (
                                  <Chip label="Yes" size="small" color="success" />
                                ) : (
                                  <Chip label="No" size="small" color="default" />
                                )}
                              </TableCell>
                              <TableCell>
                                {hasGPS && (
                                  <IconButton
                                    size="small"
                                    href={MAPS_URLS.getDirectionsUrl(lat, lng, stop.delivery?.dealer?.name || 'Delivery')}
                                    target="_blank"
                                    color="primary"
                                  >
                                    <MapIcon />
                                  </IconButton>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Paper>

                  {/* Google Maps Embed */}
                  <Box sx={{ mb: 2 }}>
                    <Button
                      variant="contained"
                      startIcon={<MapIcon />}
                      href={getRouteMapUrl(selectedRoutePlan)}
                      target="_blank"
                      fullWidth
                      sx={{ mb: 2, bgcolor: '#EF7F1B', '&:hover': { bgcolor: '#d66f15' } }}
                      disabled={!getRouteMapUrl(selectedRoutePlan)}
                    >
                      Open Full Route in Google Maps
                    </Button>
                  </Box>

                  {/* Static Map Preview */}
                  {selectedRoutePlan.optimizedRoute.length > 0 && (
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Route Preview (Click "Open Full Route" for interactive navigation)
                      </Typography>
                      <Box
                        component="img"
                        src={(() => {
                          const stops = selectedRoutePlan.optimizedRoute
                            .filter(stop => {
                              const lat = stop.delivery?.deliveryLocation?.latitude || stop.delivery?.salesOrder?.deliveryLatitude;
                              const lng = stop.delivery?.deliveryLocation?.longitude || stop.delivery?.salesOrder?.deliveryLongitude;
                              return lat && lng;
                            })
                            .map((stop, idx) => {
                              const lat = stop.delivery?.deliveryLocation?.latitude || stop.delivery?.salesOrder?.deliveryLatitude;
                              const lng = stop.delivery?.deliveryLocation?.longitude || stop.delivery?.salesOrder?.deliveryLongitude;
                              return `markers=color:${idx === 0 ? 'green' : idx === selectedRoutePlan.optimizedRoute.length - 1 ? 'red' : 'blue'}%7Clabel:${stop.sequence}%7C${lat},${lng}`;
                            })
                            .join('&');
                          
                          return `https://maps.googleapis.com/maps/api/staticmap?size=800x400&${stops}&key=${GOOGLE_MAPS_API_KEY}`;
                        })()}
                        alt="Route Map"
                        sx={{ 
                          maxWidth: '100%', 
                          height: 'auto',
                          border: '1px solid #e5e7eb',
                          borderRadius: 2,
                        }}
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    </Box>
                  )}
                </>
              ) : (
                <Alert severity="info">
                  No route stops available or GPS coordinates missing
                </Alert>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMapDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
    </div>
  );
};

export default RoutePlan;




