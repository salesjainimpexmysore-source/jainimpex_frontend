import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Avatar,
  Chip,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Button,
  IconButton,
  Tooltip,
  Alert,
  CircularProgress,
  Paper,
} from '@mui/material';
import {
  MyLocation,
  LocalShipping,
  Phone,
  Navigation,
  CenterFocusStrong,
  ClearAll,
} from '@mui/icons-material';
import { ref, onValue, off } from 'firebase/database';
import { rtdb } from '../config/firebase';
import apiService from '../services/api';
import { GOOGLE_MAPS_API_KEY, MAP_CONFIG, MAPS_URLS, mapsHelpers } from '../config/maps.config';
import useSelectedCompany from './hooks/useSelectedCompany';

// SVG truck icon for map markers
const TRUCK_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
  <circle cx="20" cy="20" r="18" fill="COLOR" stroke="#fff" stroke-width="2"/>
  <path d="M12 16h10v8H12z" fill="#fff"/>
  <path d="M22 18h4l3 3v3h-7z" fill="#fff"/>
  <circle cx="15" cy="25" r="2" fill="COLOR" stroke="#fff" stroke-width="1"/>
  <circle cx="26" cy="25" r="2" fill="COLOR" stroke="#fff" stroke-width="1"/>
</svg>`;

const LiveTrackingMap = () => {
  const { company } = useSelectedCompany();
  const [allExecutives, setAllExecutives] = useState([]);
  const [selectedExecutive, setSelectedExecutive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [error, setError] = useState('');

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const prevPositionsRef = useRef({});
  const mapsReadyRef = useRef(false);

  // Try to create the map. Called from multiple places.
  // Only succeeds when BOTH the DOM element AND google.maps are available.
  const tryInitMap = useCallback(() => {
    if (mapInstanceRef.current) return; // already created
    if (!mapRef.current) return;        // no DOM yet
    if (!window.google?.maps) return;    // script not loaded yet
    mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
      center: MAP_CONFIG.DEFAULT_CENTER,
      zoom: MAP_CONFIG.DEFAULT_ZOOM,
      ...MAP_CONFIG.MAP_OPTIONS,
    });
    setMapLoaded(true);
  }, []);

  // Callback ref — fires when the map Box DOM element appears
  const mapContainerCallback = useCallback((node) => {
    mapRef.current = node;
    // Schedule tryInitMap slightly deferred to ensure paint has happened
    if (node) setTimeout(() => tryInitMap(), 0);
  }, [tryInitMap]);

  // Load Google Maps script
  useEffect(() => {
    // Reset on mount (handles React re-mount)
    mapInstanceRef.current = null;
    Object.values(markersRef.current).forEach(m => m.marker?.setMap?.(null));
    markersRef.current = {};
    setMapLoaded(false);

    mapsHelpers.loadGoogleMapsScript().then(() => {
      mapsReadyRef.current = true;
      // Try immediately, and also deferred (covers race)
      tryInitMap();
      setTimeout(() => tryInitMap(), 50);
    }).catch(() => setError('Failed to load Google Maps'));

    return () => {
      Object.values(markersRef.current).forEach(m => m.marker?.setMap?.(null));
      markersRef.current = {};
      mapInstanceRef.current = null;
      mapsReadyRef.current = false;
      setMapLoaded(false);
    };
  }, [tryInitMap]);

  // Firebase RTDB listener
  useEffect(() => {
    if (!company) return;
    setLoading(true);

    const trackingRef = ref(rtdb, `/tracking/${company}`);
    const unsubscribe = onValue(
      trackingRef,
      (snapshot) => {
        const data = snapshot.val();
        const firebaseList = data
          ? Object.entries(data).map(([id, loc]) => {
              const lastUpdated = loc.lastUpdated || 0;
              const minutesAgo = (Date.now() - lastUpdated) / 60000;
              let status = loc.status || 'offline';
              if (status === 'active' && minutesAgo > 5) status = 'idle';
              return {
                _id: id,
                name: loc.name || 'Unknown',
                phone: loc.phone || '',
                latitude: loc.latitude || null,
                longitude: loc.longitude || null,
                lastLocationUpdate: lastUpdated,
                status,
                source: 'firebase',
              };
            })
          : [];
        mergeExecutives(firebaseList);
        setLoading(false);
      },
      () => {
        setError('Firebase connection lost');
        setLoading(false);
      },
    );

    return () => off(trackingRef);
  }, [company]);

  // API fallback
  useEffect(() => {
    if (!company) return;
    const fetchApi = async () => {
      try {
        const response = await apiService.axios.get('/de/assignments/active-executives');
        const data = response?.success ? response.data : Array.isArray(response) ? response : [];
        const apiList = (data || []).map((exec) => ({
          ...exec,
          lastLocationUpdate: exec.lastLocationUpdate
            ? new Date(exec.lastLocationUpdate).getTime()
            : null,
          source: 'api',
        }));
        mergeExecutives(apiList);
      } catch (e) {
        /* silent */
      }
    };
    fetchApi();
    const interval = setInterval(fetchApi, 15000);
    return () => clearInterval(interval);
  }, [company]);

  const apiExecsRef = useRef([]);
  const firebaseExecsRef = useRef([]);

  const mergeExecutives = (newList) => {
    if (newList.length > 0 && newList[0].source === 'firebase') {
      firebaseExecsRef.current = newList;
    } else {
      apiExecsRef.current = newList;
    }

    const merged = new Map();
    apiExecsRef.current.forEach((e) => {
      if (e.latitude && e.longitude) merged.set(e._id, e);
    });
    firebaseExecsRef.current.forEach((e) => {
      if (e.latitude && e.longitude) merged.set(e._id, e);
    });

    const list = Array.from(merged.values());
    const order = { active: 0, idle: 1, offline: 2 };
    list.sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3));
    setAllExecutives(list);
  };

  // Update markers when executives or selection changes
  useEffect(() => {
    if (mapLoaded && mapInstanceRef.current) {
      updateMapMarkers();
    }
  }, [allExecutives, mapLoaded, selectedExecutive]);

  const initializeMap = () => {
    // Legacy — replaced by tryInitMap above; kept as no-op for any stale refs
    tryInitMap();
  };

  // Create a truck marker icon
  const createTruckIcon = (color, isSelected) => {
    const svg = TRUCK_SVG.replace(/COLOR/g, color);
    const size = isSelected ? 48 : 36;
    return {
      url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
      scaledSize: new window.google.maps.Size(size, size),
      anchor: new window.google.maps.Point(size / 2, size / 2),
    };
  };

  // Smoothly animate marker to new position
  const animateMarker = (marker, newPos, duration = 1000) => {
    const startPos = marker.getPosition();
    if (!startPos) {
      marker.setPosition(newPos);
      return;
    }
    const startLat = startPos.lat();
    const startLng = startPos.lng();
    const endLat = newPos.lat();
    const endLng = newPos.lng();

    // Skip animation if distance is too small
    if (Math.abs(startLat - endLat) < 0.00001 && Math.abs(startLng - endLng) < 0.00001) return;

    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const lat = startLat + (endLat - startLat) * eased;
      const lng = startLng + (endLng - startLng) * eased;
      marker.setPosition({ lat, lng });
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  };

  const updateMapMarkers = () => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    // Determine which executives to show
    const visibleExecs = selectedExecutive
      ? allExecutives.filter((e) => e._id === selectedExecutive._id)
      : allExecutives.filter((e) => e.latitude && e.longitude);

    const visibleIds = new Set(visibleExecs.map((e) => e._id));

    // Remove markers that are no longer visible
    Object.keys(markersRef.current).forEach((id) => {
      if (!visibleIds.has(id)) {
        markersRef.current[id].setMap(null);
        delete markersRef.current[id];
      }
    });

    const bounds = new window.google.maps.LatLngBounds();

    visibleExecs.forEach((exec) => {
      if (!exec.latitude || !exec.longitude) return;

      const newPos = new window.google.maps.LatLng(exec.latitude, exec.longitude);
      const isSelected = selectedExecutive?._id === exec._id;
      const color = exec.status === 'active' ? '#10b981' : exec.status === 'idle' ? '#f59e0b' : '#6b7280';

      if (markersRef.current[exec._id]) {
        // Existing marker — animate to new position (moving truck effect)
        const marker = markersRef.current[exec._id];
        animateMarker(marker, newPos);
        marker.setIcon(createTruckIcon(color, isSelected));
      } else {
        // New marker
        const marker = new window.google.maps.Marker({
          position: newPos,
          map,
          title: exec.name,
          icon: createTruckIcon(color, isSelected),
          zIndex: isSelected ? 999 : 1,
        });

        const infoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding:8px;min-width:150px;">
              <p style="margin:0;font-weight:700;font-size:14px;">${exec.name}</p>
              <p style="margin:4px 0 0;color:#6b7280;font-size:12px;">${exec.phone}</p>
              <p style="margin:4px 0 0;color:${color};font-size:12px;font-weight:600;">● ${exec.status}</p>
            </div>
          `,
        });

        marker.addListener('click', () => {
          setSelectedExecutive(exec);
          infoWindow.open(map, marker);
        });

        markersRef.current[exec._id] = marker;
      }

      bounds.extend(newPos);
    });

    // Fit bounds
    if (visibleExecs.length > 0) {
      if (visibleExecs.length === 1) {
        map.panTo({ lat: visibleExecs[0].latitude, lng: visibleExecs[0].longitude });
        map.setZoom(15);
      } else {
        map.fitBounds(bounds);
        const listener = window.google.maps.event.addListener(map, 'idle', () => {
          if (map.getZoom() > 16) map.setZoom(16);
          window.google.maps.event.removeListener(listener);
        });
      }
    }
  };

  const centerOnExecutive = (exec) => {
    setSelectedExecutive(exec);
  };

  const clearSelection = () => {
    setSelectedExecutive(null);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return { bg: '#d1fae5', color: '#059669' };
      case 'idle': return { bg: '#fef3c7', color: '#d97706' };
      default: return { bg: '#e5e7eb', color: '#6b7280' };
    }
  };

  const formatLastUpdate = (timestamp) => {
    if (!timestamp) return 'Never';
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    return `${Math.floor(minutes / 60)}h ago`;
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#1f2937', mb: 1 }}>
            Live Tracking Map
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Real-time GPS tracking · {selectedExecutive ? `Showing: ${selectedExecutive.name}` : `Showing all (${allExecutives.filter(e => e.latitude).length})`}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {selectedExecutive && (
            <Button variant="outlined" startIcon={<ClearAll />} onClick={clearSelection} size="small">
              Show All
            </Button>
          )}
          <Chip label="🔴 Live" color="success" size="small" />
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Grid container spacing={3}>
        {/* Executives List */}
        <Grid item xs={12} md={3}>
          <Card sx={{ maxHeight: 700, overflow: 'auto' }}>
            <CardContent sx={{ p: 1 }}>
              <Typography variant="subtitle2" sx={{ px: 1, py: 0.5, fontWeight: 700 }}>
                Delivery Executives ({allExecutives.length})
              </Typography>

              {loading && allExecutives.length === 0 ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : allExecutives.length === 0 ? (
                <Alert severity="info" sx={{ m: 1 }}>No executives online</Alert>
              ) : (
                <List dense>
                  {allExecutives.map((exec) => {
                    const statusStyle = getStatusColor(exec.status);
                    const isSelected = selectedExecutive?._id === exec._id;
                    return (
                      <ListItem
                        key={exec._id}
                        button
                        selected={isSelected}
                        onClick={() => centerOnExecutive(exec)}
                        sx={{
                          borderRadius: 1,
                          mb: 0.5,
                          '&.Mui-selected': { bgcolor: '#FFF5ED', borderLeft: '3px solid #EF7F1B' },
                        }}
                      >
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: statusStyle.color, width: 32, height: 32 }}>
                            <LocalShipping sx={{ fontSize: 16 }} />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={<Typography variant="body2" sx={{ fontWeight: 600 }}>{exec.name}</Typography>}
                          secondary={
                            <Typography variant="caption" color="text.secondary">
                              {formatLastUpdate(exec.lastLocationUpdate)}
                            </Typography>
                          }
                        />
                        <Chip
                          label={exec.status}
                          size="small"
                          sx={{ bgcolor: statusStyle.bg, color: statusStyle.color, fontSize: '0.65rem', height: 20 }}
                        />
                      </ListItem>
                    );
                  })}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Map */}
        <Grid item xs={12} md={9}>
          <Card sx={{ height: '700px', position: 'relative' }}>
            <CardContent sx={{ height: '100%', p: 0 }}>
              <Box ref={mapContainerCallback} sx={{ height: '100%', width: '100%', bgcolor: '#f8fafc' }} />

              {!mapLoaded && (
                <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                  <CircularProgress />
                </Box>
              )}

              {/* Selected executive overlay */}
              {selectedExecutive && (
                <Paper
                  sx={{ position: 'absolute', bottom: 16, left: 16, right: 16, p: 2, bgcolor: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(10px)', zIndex: 1000 }}
                  elevation={3}
                >
                  <Grid container spacing={2} alignItems="center">
                    <Grid item>
                      <Avatar sx={{ bgcolor: '#EF7F1B', width: 40, height: 40 }}>
                        <LocalShipping />
                      </Avatar>
                    </Grid>
                    <Grid item xs>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{selectedExecutive.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {selectedExecutive.phone} · Updated {formatLastUpdate(selectedExecutive.lastLocationUpdate)}
                      </Typography>
                    </Grid>
                    <Grid item>
                      <Chip
                        label={selectedExecutive.status === 'active' ? '🟢 Moving' : selectedExecutive.status}
                        color={selectedExecutive.status === 'active' ? 'success' : 'warning'}
                        size="small"
                      />
                    </Grid>
                    <Grid item>
                      <Button
                        variant="outlined" size="small" startIcon={<Navigation />}
                        href={MAPS_URLS.getDirectionsUrl(selectedExecutive.latitude, selectedExecutive.longitude, selectedExecutive.name)}
                        target="_blank"
                      >
                        Directions
                      </Button>
                    </Grid>
                    <Grid item>
                      <Button variant="text" size="small" onClick={clearSelection}>
                        Show All
                      </Button>
                    </Grid>
                  </Grid>
                </Paper>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default LiveTrackingMap;
