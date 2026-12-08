import React, { useState, useEffect, useRef } from 'react';
import { Box, Typography, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import {
  Route,
  MapPin,
  Truck,
  Flag,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import apiService from '../services/api';
import { withCompany } from './utils/companyUtils';
import { mapsHelpers, MAP_CONFIG } from '../config/maps.config';
import { DeButton, DeAlert, DeEmptyState, DeStatCard } from './components/de-ui';

// Visual role per stop: first = origin, last = destination, everything between = waypoint.
const STOP_TONES = {
  first: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: 'text-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700',
    pillLabel: 'Start',
  },
  last: {
    badge: 'border-red-200 bg-red-50 text-red-700',
    icon: 'text-red-500',
    pill: 'bg-red-50 text-red-700',
    pillLabel: 'End',
  },
  middle: {
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
    icon: 'text-blue-500',
    pill: '',
    pillLabel: '',
  },
};

const PANEL_CLS = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm';

const RouteOptimization = ({ selectedOrders, onRouteOptimized }) => {
  const [optimizedRoute, setOptimizedRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mapDialogOpen, setMapDialogOpen] = useState(false);
  const [error, setError] = useState(null);
  const [lastOptimizedOrders, setLastOptimizedOrders] = useState('');

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const polylineRef = useRef(null);
  const markersRef = useRef([]);

  useEffect(() => {
    if (selectedOrders && selectedOrders.length > 0) {
      const currentOrderIds = JSON.stringify([...selectedOrders].sort());
      if (currentOrderIds !== lastOptimizedOrders) {
        setLastOptimizedOrders(currentOrderIds);
        optimizeRoute();
      }
    } else {
      setOptimizedRoute(null);
      setLastOptimizedOrders('');
    }
  }, [selectedOrders]);

  const optimizeRoute = async () => {
    if (!selectedOrders || selectedOrders.length === 0) {
      setError('Please select orders first');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await apiService.axios.post(
        '/de/assignments/optimize-route',
        withCompany({ orderIds: selectedOrders }),
      );

      if (response?.success) {
        const routeData = response.data;
        setOptimizedRoute(routeData);
        if (onRouteOptimized) onRouteOptimized(routeData.route);
      } else {
        setError(response?.message || 'Failed to optimize route');
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to optimize route';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Draw route on map when dialog opens
  useEffect(() => {
    if (mapDialogOpen && optimizedRoute) {
      setTimeout(() => drawRouteOnMap(), 300);
    }
  }, [mapDialogOpen]);

  const drawRouteOnMap = async () => {
    if (!mapRef.current || !optimizedRoute) return;

    try {
      await mapsHelpers.loadGoogleMapsScript();
    } catch {
      return;
    }

    // Initialize map
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
        center: MAP_CONFIG.DEFAULT_CENTER,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
      });
    }

    const map = mapInstanceRef.current;

    // Clear previous markers and polyline
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const bounds = new window.google.maps.LatLngBounds();
    const routeStops = optimizedRoute.route.filter((s) => s.latitude && s.longitude);

    if (routeStops.length === 0) return;

    // Draw encoded polyline from Google Routes API
    if (optimizedRoute.polyline) {
      const decodedPath = window.google.maps.geometry.encoding.decodePath(optimizedRoute.polyline);
      polylineRef.current = new window.google.maps.Polyline({
        path: decodedPath,
        geodesic: true,
        strokeColor: '#EF7F1B',
        strokeOpacity: 0.9,
        strokeWeight: 5,
        map,
      });
      decodedPath.forEach((p) => bounds.extend(p));
    } else {
      // Fallback: draw straight lines between stops
      const path = routeStops.map((s) => ({ lat: s.latitude, lng: s.longitude }));
      polylineRef.current = new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#EF7F1B',
        strokeOpacity: 0.8,
        strokeWeight: 4,
        map,
      });
    }

    // Add numbered markers for each stop
    routeStops.forEach((stop, index) => {
      const pos = { lat: stop.latitude, lng: stop.longitude };
      const isFirst = index === 0;
      const isLast = index === routeStops.length - 1;
      const color = isFirst ? '#10b981' : isLast ? '#ef4444' : '#3b82f6';

      const marker = new window.google.maps.Marker({
        position: pos,
        map,
        label: {
          text: `${stop.sequence}`,
          color: '#fff',
          fontWeight: 'bold',
          fontSize: '12px',
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 16,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
        title: `${stop.sequence}. ${stop.dealerName}`,
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="padding:6px"><strong>Stop ${stop.sequence}</strong><br/>${stop.dealerName}<br/><small>${stop.dealerAddress || ''}</small><br/><small>#${stop.orderNumber}</small></div>`,
      });
      marker.addListener('click', () => infoWindow.open(map, marker));

      markersRef.current.push(marker);
      bounds.extend(pos);
    });

    map.fitBounds(bounds);
  };

  const generateGoogleMapsNavUrl = () => {
    if (!optimizedRoute?.route) return null;
    const points = optimizedRoute.route.filter((s) => s.latitude && s.longitude);
    if (points.length === 0) return null;

    const origin = points[0];
    const dest = points[points.length - 1];
    const waypoints = points.slice(1, -1).map((p) => `${p.latitude},${p.longitude}`).join('|');

    return `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${dest.latitude},${dest.longitude}${waypoints ? '&waypoints=' + waypoints : ''}&travelmode=driving`;
  };

  if (!selectedOrders || selectedOrders.length === 0) {
    return (
      <div className={PANEL_CLS}>
        <DeEmptyState
          icon={Route}
          title="Select orders to optimize a route"
          subtitle="Choose orders from the table and the best delivery sequence will be calculated here."
        />
      </div>
    );
  }

  const hasDistance = parseFloat(optimizedRoute?.estimatedDistance) > 0;
  const hasDuration = optimizedRoute?.estimatedDuration > 0;
  const navUrl = generateGoogleMapsNavUrl();
  const stopCount = optimizedRoute?.route?.length || 0;

  return (
    <div className={PANEL_CLS}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-md shadow-orange-200">
            <Route size={18} />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight text-slate-900">Route optimization</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {optimizedRoute?.message ||
                `Optimizing ${selectedOrders.length} ${selectedOrders.length === 1 ? 'order' : 'orders'}...`}
            </p>
          </div>
        </div>
        <DeButton
          variant="secondary"
          icon={RefreshCw}
          onClick={optimizeRoute}
          disabled={loading}
          loading={loading}
        >
          Re-optimize
        </DeButton>
      </div>

      {error && <DeAlert type="error" message={error} onClose={() => setError(null)} />}

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10">
          <Loader2 size={26} className="animate-spin text-orange-500" />
          <p className="text-sm font-medium text-slate-500">Calling Google Routes API...</p>
        </div>
      ) : optimizedRoute ? (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <DeStatCard label="Stops" value={optimizedRoute.totalOrders} tone="blue" />
            <DeStatCard
              label="Distance"
              value={hasDistance ? `${optimizedRoute.estimatedDistance} km` : '—'}
              tone="green"
            />
            <DeStatCard
              label="Est. time"
              value={hasDuration ? `${optimizedRoute.estimatedDuration} min` : '—'}
              tone="orange"
            />
          </div>

          {(!hasDistance || !hasDuration) && (
            <p className="mb-4 text-xs text-slate-400">
              Distance and travel time need a Google Routes API key. The sequence below uses
              nearest-neighbour ordering.
            </p>
          )}

          <div className="mb-4 space-y-2">
            {optimizedRoute.route.map((stop, index) => {
              const isFirst = index === 0;
              const isLast = index === optimizedRoute.route.length - 1;
              const tone = isFirst
                ? STOP_TONES.first
                : isLast
                  ? STOP_TONES.last
                  : STOP_TONES.middle;
              const StopIcon = isFirst ? MapPin : isLast ? Flag : Truck;

              return (
                <div
                  key={stop.orderId || index}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5"
                >
                  <div className="flex shrink-0 items-center gap-2">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold ${tone.badge}`}
                    >
                      {stop.sequence}
                    </div>
                    <StopIcon size={15} className={tone.icon} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-slate-800">
                        {stop.dealerName}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                        #{stop.orderNumber}
                      </span>
                      {(isFirst || isLast) && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${tone.pill}`}
                        >
                          {tone.pillLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {stop.dealerAddress || 'Address not available'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <DeButton variant="primary" icon={MapIcon} onClick={() => setMapDialogOpen(true)}>
              View route on map
            </DeButton>
            {navUrl && (
              <DeButton variant="secondary" icon={Navigation} href={navUrl} target="_blank" rel="noreferrer">
                Navigate in Google Maps
              </DeButton>
            )}
          </div>
        </>
      ) : null}

      <Dialog open={mapDialogOpen} onClose={() => setMapDialogOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ bgcolor: '#EF7F1B', color: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MapIcon size={20} />
            <Typography variant="h6">Optimized route map</Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          {optimizedRoute && (
            <p className="mb-3 text-sm text-slate-600">
              {stopCount} {stopCount === 1 ? 'stop' : 'stops'}
              {hasDistance && ` · ${optimizedRoute.estimatedDistance} km`}
              {hasDuration && ` · ~${optimizedRoute.estimatedDuration} min`}
            </p>
          )}
          <Box ref={mapRef} sx={{ height: '500px', borderRadius: 2, overflow: 'hidden' }} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <DeButton variant="secondary" onClick={() => setMapDialogOpen(false)}>
            Close
          </DeButton>
          {navUrl && (
            <DeButton variant="primary" icon={Navigation} href={navUrl} target="_blank" rel="noreferrer">
              Open navigation
            </DeButton>
          )}
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default RouteOptimization;
