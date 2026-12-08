import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MapPin, MapPinOff, Phone, Truck, Navigation, Radio, Wifi, WifiOff, Users, Store } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { rtdb } from '../config/firebase';
import apiService from '../services/api';
import { MAPS_URLS, MAP_CONFIG, mapsHelpers } from '../config/maps.config';
import useSelectedCompany from './hooks/useSelectedCompany';
import { DePageHeader, DeStatCard, DeEmptyState, DeLoading } from './components/de-ui';

const STATUS_STYLE = {
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  idle: 'bg-amber-100 text-amber-800 border-amber-200',
  stale: 'bg-orange-100 text-orange-800 border-orange-200',
  gps_off: 'bg-rose-100 text-rose-800 border-rose-200',
  offline: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_LABEL = {
  active: 'Active',
  idle: 'Idle',
  stale: 'Signal Lost',
  gps_off: 'Location Off',
  offline: 'Offline',
};

const IDLE_MIN = 5;    // active but no fix for >5m → idle
const STALE_MIN = 15;  // active but no fix for >15m → signal lost

// Truck marker using custom PNG image
const makeTruckSvg = (color, isSelected) => {
  // Use the custom truck PNG from public folder
  return '/box-truck.png';
};

export default function LiveTracking() {
  const { company } = useSelectedCompany();
  const [firebaseExecs, setFirebaseExecs] = useState([]);
  const [apiExecs, setApiExecs] = useState([]);
  const [selectedExecutive, setSelectedExecutive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const dealerMarkersRef = useRef({});
  const [showDealers, setShowDealers] = useState(false);
  const [dealers, setDealers] = useState([]);
  const [mapReady, setMapReady] = useState(false);

  // Initialize map — retry until both Google Maps and DOM are available.
  // Handles: fresh load, navigation back, refresh — all cases.
  useEffect(() => {
    let timer;
    let attempts = 0;

    const tryInit = () => {
      attempts++;
      // Both conditions must be met
      if (window.google?.maps && mapContainerRef.current && !mapInstanceRef.current) {
        const map = new window.google.maps.Map(mapContainerRef.current, {
          center: MAP_CONFIG.DEFAULT_CENTER,
          zoom: MAP_CONFIG.DEFAULT_ZOOM,
          disableDefaultUI: false,
          zoomControl: true,
          mapTypeControl: true,
          streetViewControl: true,
          fullscreenControl: true,
        });
        mapInstanceRef.current = map;

        // Office marker (fixed pin)
        if (MAP_CONFIG.OFFICE) {
          const officeSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='52' height='62' viewBox='0 0 52 62'>
            <path d='M26 2C13 2 2 13 2 26c0 16 24 34 24 34s24-18 24-34C50 13 39 2 26 2z' fill='#1e40af' stroke='#fff' stroke-width='2'/>
            <rect x='14' y='14' width='24' height='22' rx='2' fill='#fff'/>
            <rect x='17' y='17' width='6' height='5' rx='1' fill='#3b82f6'/>
            <rect x='25' y='17' width='6' height='5' rx='1' fill='#3b82f6'/>
            <rect x='33' y='17' width='2' height='16' fill='#93c5fd'/>
            <rect x='17' y='24' width='6' height='5' rx='1' fill='#3b82f6'/>
            <rect x='25' y='24' width='6' height='5' rx='1' fill='#3b82f6'/>
            <rect x='21' y='31' width='6' height='5' fill='#1e40af'/>
            <rect x='8' y='50' width='36' height='10' rx='5' fill='#1e40af'/>
            <text x='26' y='58' text-anchor='middle' font-family='Arial' font-size='8' font-weight='bold' fill='#fff'>OFFICE</text>
          </svg>`;
          new window.google.maps.Marker({
            position: MAP_CONFIG.OFFICE,
            map,
            title: MAP_CONFIG.OFFICE.name + '\n' + MAP_CONFIG.OFFICE.address,
            icon: {
              url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(officeSvg),
              scaledSize: new window.google.maps.Size(52, 62),
              anchor: new window.google.maps.Point(26, 48),
            },
            zIndex: 5,
          });
        }

        setMapReady(true);
        setMapLoaded(true);
        return; // done
      }
      // Keep trying for up to 10 seconds
      if (attempts < 100) {
        timer = setTimeout(tryInit, 100);
      }
    };

    // Start loading the script (no-op if already loaded)
    mapsHelpers.loadGoogleMapsScript().then(tryInit).catch(() => {});
    // Also try immediately in case script is already loaded
    setTimeout(tryInit, 50);

    return () => {
      clearTimeout(timer);
      mapInstanceRef.current = null;
      Object.values(markersRef.current).forEach((m) => m.setMap && m.setMap(null));
      markersRef.current = {};
      Object.values(dealerMarkersRef.current).forEach((m) => m.setMap && m.setMap(null));
      dealerMarkersRef.current = {};
      setMapReady(false);
    };
  }, []);

  // Firebase RTDB listener
  useEffect(() => {
    if (!company) return;
    setLoading(true);
    const trackingRef = ref(rtdb, `/tracking/${company}`);
    const unsub = onValue(
      trackingRef,
      (snapshot) => {
        const data = snapshot.val();
        if (!data) { setFirebaseExecs([]); setLoading(false); return; }
        const list = Object.entries(data).map(([id, loc]) => {
          const lastUpdated = loc.lastUpdated || 0;
          const minutesAgo = (Date.now() - lastUpdated) / 60000;
          let status = loc.status || 'offline';
          if (status === 'gps_off') {
            if (minutesAgo > STALE_MIN) status = 'offline';
          } else if (status === 'active') {
            if (minutesAgo > STALE_MIN) status = 'stale';
            else if (minutesAgo > IDLE_MIN) status = 'idle';
          }
          return { _id: id, name: loc.name || 'Unknown', phone: loc.phone || '', latitude: loc.latitude, longitude: loc.longitude, speed: loc.speed, lastLocationUpdate: lastUpdated, status, source: 'firebase' };
        });
        setFirebaseExecs(list);
        setConnected(true);
        setLoading(false);
      },
      () => { setConnected(false); setLoading(false); },
    );
    return () => unsub();
  }, [company]);

  // API fallback
  useEffect(() => {
    if (!company) return;
    const fetch = async () => {
      try {
        const res = await apiService.axios.get('/de/assignments/active-executives');
        const data = res?.success ? res.data : Array.isArray(res) ? res : [];
        setApiExecs((data || []).map((e) => ({ ...e, lastLocationUpdate: e.lastLocationUpdate ? new Date(e.lastLocationUpdate).getTime() : null, source: 'api' })));
      } catch (e) { /* silent */ }
    };
    fetch();
    const interval = setInterval(fetch, 15000);
    return () => clearInterval(interval);
  }, [company]);

  // Fetch dealers with coordinates for map pins
  useEffect(() => {
    if (!showDealers) return;
    const fetchDealers = async () => {
      try {
        const res = await apiService.axios.get('/dealers', { params: { limit: 500 } });
        const data = res?.success !== false ? (res?.dealers || res?.data || res || []) : [];
        const withCoords = (Array.isArray(data) ? data : []).filter(
          (d) => d.location?.coordinates?.lat && d.location?.coordinates?.lng
        );
        setDealers(withCoords);
      } catch { /* silent */ }
    };
    fetchDealers();
  }, [showDealers]);

  // Show/hide dealer markers on map
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (!showDealers) {
      // Remove all dealer markers
      Object.values(dealerMarkersRef.current).forEach((m) => m.setMap(null));
      dealerMarkersRef.current = {};
      return;
    }

    // Add dealer markers
    dealers.forEach((dealer) => {
      if (dealerMarkersRef.current[dealer._id]) return; // already on map
      const lat = dealer.location.coordinates.lat;
      const lng = dealer.location.coordinates.lng;
      const marker = new window.google.maps.Marker({
        position: { lat, lng },
        map,
        title: dealer.name,
        icon: {
          url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36"><path d="M14 0C6.3 0 0 6.3 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.3 21.7 0 14 0z" fill="#6366f1"/><circle cx="14" cy="14" r="6" fill="#fff"/></svg>`)}`,
          scaledSize: new window.google.maps.Size(28, 36),
          anchor: new window.google.maps.Point(14, 36),
        },
        zIndex: 0,
      });
      // Info window on click
      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="padding:4px 8px;font-size:12px;"><strong>${dealer.name}</strong><br/><span style="color:#64748b">${dealer.location.formattedAddress || dealer.address || ''}</span></div>`,
      });
      marker.addListener('click', () => infoWindow.open(map, marker));
      dealerMarkersRef.current[dealer._id] = marker;
    });
  }, [showDealers, dealers, mapReady]);

  // Merge sources — include all executives (even without coordinates) for the sidebar
  const executives = useMemo(() => {
    const merged = new Map();
    apiExecs.forEach((e) => merged.set(e._id, e));
    firebaseExecs.forEach((e) => { if (e.latitude && e.longitude) merged.set(e._id, { ...merged.get(e._id), ...e }); else if (!merged.has(e._id)) merged.set(e._id, e); });
    const list = Array.from(merged.values());
    const order = { active: 0, idle: 1, stale: 2, gps_off: 3, offline: 4 };
    list.sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5));
    return list;
  }, [firebaseExecs, apiExecs]);

  // Stop loading after timeout
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 3000);
    return () => clearTimeout(t);
  }, []);

  // Update selected executive data (don't auto-select first)
  useEffect(() => {
    if (selectedExecutive) {
      const updated = executives.find((e) => e._id === selectedExecutive._id);
      if (updated) setSelectedExecutive(updated);
    }
  }, [executives]);

  // Update map markers with truck icons + smooth animation
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    // Which executives to show on map (hide offline unless selected)
    const visible = selectedExecutive
      ? executives.filter((e) => e._id === selectedExecutive._id && e.latitude && e.longitude)
      : executives.filter((e) => e.latitude && e.longitude && e.status !== 'offline');

    const visibleIds = new Set(visible.map((e) => e._id));

    // Remove old markers
    Object.keys(markersRef.current).forEach((id) => {
      if (!visibleIds.has(id)) {
        markersRef.current[id].setMap(null);
        delete markersRef.current[id];
      }
    });

    const bounds = new window.google.maps.LatLngBounds();

    visible.forEach((exec) => {
      const newPos = new window.google.maps.LatLng(exec.latitude, exec.longitude);
      const isSelected = selectedExecutive?._id === exec._id;
      const color = exec.status === 'active' ? '#10b981' : exec.status === 'idle' ? '#f59e0b' : '#6b7280';
      const iconUrl = makeTruckSvg(color, isSelected);
      const size = isSelected ? 48 : 38;

      if (markersRef.current[exec._id]) {
        // Animate existing marker to new position
        const marker = markersRef.current[exec._id];
        animateMarker(marker, newPos);
        marker.setIcon({ url: iconUrl, scaledSize: new window.google.maps.Size(size, size), anchor: new window.google.maps.Point(size / 2, size / 2) });
        marker.setZIndex(isSelected ? 999 : 1);
      } else {
        // Create new marker
        const marker = new window.google.maps.Marker({
          position: newPos,
          map,
          title: exec.name,
          icon: { url: iconUrl, scaledSize: new window.google.maps.Size(size, size), anchor: new window.google.maps.Point(size / 2, size / 2) },
          zIndex: isSelected ? 999 : 1,
        });
        marker.addListener('click', () => setSelectedExecutive(exec));
        markersRef.current[exec._id] = marker;
      }
      bounds.extend(newPos);
    });

    // Fit map
    if (visible.length === 1 && visible[0].latitude) {
      map.panTo({ lat: visible[0].latitude, lng: visible[0].longitude });
      if (map.getZoom() < 14) map.setZoom(15);
    } else if (visible.length > 1) {
      map.fitBounds(bounds);
      const listener = window.google.maps.event.addListener(map, 'idle', () => {
        if (map.getZoom() > 16) map.setZoom(16);
        window.google.maps.event.removeListener(listener);
      });
    }
  }, [executives, selectedExecutive, mapReady]);

  // Smooth marker animation
  const animateMarker = (marker, newPos) => {
    const startPos = marker.getPosition();
    if (!startPos) { marker.setPosition(newPos); return; }
    const sLat = startPos.lat(), sLng = startPos.lng();
    const eLat = newPos.lat(), eLng = newPos.lng();
    if (Math.abs(sLat - eLat) < 0.00001 && Math.abs(sLng - eLng) < 0.00001) return;
    const start = Date.now();
    const duration = 1000;
    const step = () => {
      const p = Math.min((Date.now() - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      marker.setPosition({ lat: sLat + (eLat - sLat) * ease, lng: sLng + (eLng - sLng) * ease });
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const formatLastUpdate = (ts) => {
    if (!ts) return 'Never';
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
  };

  const activeCount = executives.filter((e) => e.status === 'active').length;
  const onlineCount = executives.filter((e) => e.status !== 'offline').length;
  const issuesCount = executives.filter((e) => e.status === 'gps_off' || e.status === 'stale').length;

  return (
    <div className="w-full">
      <DePageHeader
        title="Live Tracking"
        subtitle={connected ? 'Real-time via Firebase · truck markers move live' : '⚠️ Firebase disconnected — using API'}
        icon={Radio}
        loading={loading}
        onRefresh={() => window.location.reload()}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DeStatCard label="On route" value={activeCount} tone="green" icon={Truck} />
        <DeStatCard label="Online" value={onlineCount} tone="blue" icon={connected ? Wifi : WifiOff} />
        <DeStatCard label="Location Off / Lost" value={issuesCount} tone={issuesCount > 0 ? 'red' : 'default'} icon={MapPinOff} />
        <DeStatCard
          label="Selected"
          value={selectedExecutive?.name || '—'}
          sub={selectedExecutive ? formatLastUpdate(selectedExecutive.lastLocationUpdate) : ''}
          tone="orange"
        />
      </div>

      {/* Dealer pins toggle */}
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setShowDealers(!showDealers)}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${showDealers ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
        >
          <Store size={14} />
          {showDealers ? `Dealers on map (${dealers.length})` : 'Show Dealers on Map'}
        </button>
      </div>

      {loading && executives.length === 0 ? (
        <DeLoading label="Fetching live locations..." />
      ) : executives.length === 0 ? (
        <DeEmptyState icon={Truck} title="No active executives" subtitle="Executives appear here when they start live tracking on their app" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Sidebar */}
          <div className="lg:col-span-4 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm max-h-[640px] overflow-y-auto">
            {/* Show All button */}
            {selectedExecutive && (
              <button
                type="button"
                onClick={() => setSelectedExecutive(null)}
                className="w-full rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition mb-1"
              >
                <Users size={12} className="inline mr-1" /> Show All on Map
              </button>
            )}

            {executives.map((exec) => {
              const selected = selectedExecutive?._id === exec._id;
              const st = STATUS_STYLE[exec.status] || STATUS_STYLE.offline;
              return (
                <button
                  key={exec._id}
                  type="button"
                  onClick={() => setSelectedExecutive(exec)}
                  className={`w-full rounded-xl border p-3 text-left transition ${selected ? 'border-orange-300 bg-orange-50 shadow-sm' : 'border-slate-100 hover:bg-slate-50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{exec.name}</p>
                      <p className="text-xs text-slate-500">{exec.phone}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${st}`}>{STATUS_LABEL[exec.status] || exec.status}</span>
                      {exec.status === 'active' && exec.source === 'firebase' && <span className="text-[9px] text-emerald-600 font-medium">⚡ Live</span>}
                      {exec.status === 'gps_off' && <span className="text-[9px] text-rose-600 font-medium">📍 GPS off</span>}
                      {exec.status === 'stale' && <span className="text-[9px] text-orange-600 font-medium">⚠ No signal</span>}
                    </div>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">Updated {formatLastUpdate(exec.lastLocationUpdate)}</p>
                  {exec.speed > 0 && <p className="text-[10px] text-blue-500">Speed: {(exec.speed * 3.6).toFixed(1)} km/h</p>}
                </button>
              );
            })}
          </div>

          {/* Map with truck markers */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden relative" style={{ height: '520px' }}>
            <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

            {!mapReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                <p className="text-slate-500">Loading map...</p>
              </div>
            )}

            {/* Selected executive info bar */}
            {selectedExecutive && selectedExecutive.latitude && (
              <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-lg px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 text-sm">{selectedExecutive.name}</p>
                  <a href={`tel:${selectedExecutive.phone}`} className="text-xs text-blue-600 flex items-center gap-1">
                    <Phone size={11} /> {selectedExecutive.phone}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[selectedExecutive.status]}`}>
                    {selectedExecutive.status === 'active' ? '🟢 Moving' : (STATUS_LABEL[selectedExecutive.status] || selectedExecutive.status)}
                  </span>
                  <a
                    href={MAPS_URLS.getDirectionsUrl(selectedExecutive.latitude, selectedExecutive.longitude, selectedExecutive.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    <Navigation size={12} /> Directions
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
