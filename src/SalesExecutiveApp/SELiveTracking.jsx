import { useState, useEffect, useRef, useMemo } from 'react';
import { MapPinOff, Phone, Users, Navigation, Radio, Wifi, WifiOff, Store, Route } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { rtdb } from '../config/firebase';
import apiService from '../services/api';
import { MAP_CONFIG, MAPS_URLS, mapsHelpers } from '../config/maps.config';
import useSelectedCompany from '../DeliveryExecutiveApp/hooks/useSelectedCompany';

// Haversine distance in km between two lat/lng points
const distKm = (a, b) => {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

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

// Minutes thresholds
const IDLE_MIN = 5;    // active but no fix for >5m → idle
const STALE_MIN = 15;  // active but no fix for >15m → signal lost (app killed / no network)

// Marker pin colored by status with the executive's name on a tag.
// Renders a "person" figure inside a teardrop pin — easy to tell people apart.
const PIN_COLOR = {
  active: '#10b981',   // green
  idle: '#f59e0b',     // amber
  stale: '#f97316',    // orange
  gps_off: '#ef4444',  // red
  offline: '#94a3b8',  // grey
};

const escapeXml = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const makeExecPin = (name, status, isSelected) => {
  const color = PIN_COLOR[status] || '#3b82f6';
  const label = (name || 'SE').length > 14 ? `${name.slice(0, 13)}…` : (name || 'SE');
  const scale = isSelected ? 0.75 : 0.6;
  const tagBaseW = Math.max(46, label.length * 7.2 + 16);
  const VW = Math.max(tagBaseW, 50);
  const VH = 82;
  const w = Math.round(VW * scale);
  const h = Math.round(VH * scale);
  const cx = VW / 2;
  const tagH = 18;
  const outline = '#0f172a';

  // Body parts (clean, proportioned standing person — no location pin)
  const shapes =
    `<circle cx='${cx}' cy='30' r='9'/>
     <rect x='${cx - 9}' y='40' width='18' height='22' rx='8'/>
     <rect x='${cx - 15}' y='41' width='6.5' height='17' rx='3.2'/>
     <rect x='${cx + 8.5}' y='41' width='6.5' height='17' rx='3.2'/>
     <rect x='${cx - 8}' y='58' width='6.5' height='20' rx='3.2'/>
     <rect x='${cx + 1.5}' y='58' width='6.5' height='20' rx='3.2'/>`;

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${VW} ${VH}'>
      <rect x='${cx - tagBaseW / 2}' y='0' width='${tagBaseW}' height='${tagH}' rx='${tagH / 2}' fill='#ffffff' stroke='${color}' stroke-width='1.5'/>
      <text x='${cx}' y='${Math.round(tagH * 0.72)}' text-anchor='middle' font-family='Arial,Helvetica,sans-serif' font-size='10' font-weight='700' fill='#0f172a'>${escapeXml(label)}</text>
      <g fill='${outline}' stroke='${outline}' stroke-width='3' stroke-linejoin='round'>${shapes}</g>
      <g fill='${color}'>${shapes}</g>
    </svg>`;
  return { url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg), w, h };
};

export default function SELiveTracking() {
  const { company } = useSelectedCompany();
  const [executives, setExecutives] = useState([]);
  const [selectedExec, setSelectedExec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const dealerMarkersRef = useRef({});
  const didFitAllRef = useRef(false);
  const lastSelIdRef = useRef(null);
  const [showDealers, setShowDealers] = useState(false);
  const [dealers, setDealers] = useState([]);

  // Trail (breadcrumb) state — per selected executive
  const [showTrail, setShowTrail] = useState(false);
  const [trailDate, setTrailDate] = useState(new Date().toISOString().slice(0, 10));
  const [trailKm, setTrailKm] = useState(0);
  const [trailPoints, setTrailPoints] = useState(0);
  const [trailData, setTrailData] = useState([]); // [{lat,lng,t}]
  const trailLineRef = useRef(null);
  const trailDotsRef = useRef([]);
  const trailFitKeyRef = useRef(null);

  // Replay
  const [replayIdx, setReplayIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const replayMarkerRef = useRef(null);
  const replayTimerRef = useRef(null);

  // Idle/stop markers
  const stopMarkersRef = useRef([]);

  // Dealer visits for the selected exec on the trail date (Point 9 overlay + coverage)
  const [visits, setVisits] = useState([]);
  const [assignedCount, setAssignedCount] = useState(0);
  const visitMarkersRef = useRef([]);

  // Live snapshot of the selected exec (keeps the info card in sync as they move)
  const selectedLive = selectedExec
    ? (executives.find((e) => e._id === selectedExec._id) || selectedExec)
    : null;

  // Load Google Maps
  useEffect(() => {
    mapsHelpers.loadGoogleMapsScript().then(() => setMapLoaded(true)).catch(() => {});
    return () => {
      // Cleanup on unmount — clear stale map
      mapInstanceRef.current = null;
    };
  }, []);

  // Init map when ready (handles remount correctly)
  useEffect(() => {
    if (mapLoaded && mapContainerRef.current) {
      // Always create fresh map (handles remount where DOM is new)
      mapInstanceRef.current = null;
      requestAnimationFrame(() => {
        if (mapContainerRef.current) {
          const map = new window.google.maps.Map(mapContainerRef.current, {
            center: MAP_CONFIG.DEFAULT_CENTER,
            zoom: MAP_CONFIG.DEFAULT_ZOOM,
            mapTypeControl: true,
            streetViewControl: true,
            streetViewControlOptions: { position: 3 },
            fullscreenControl: true,
          });
          mapInstanceRef.current = map;

          // Office marker (fixed pin with label)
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
        }
      });
    }
  }, [mapLoaded]);

  // Firebase RTDB listener for SE tracking
  useEffect(() => {
    if (!company) return;
    setLoading(true);
    didFitAllRef.current = false; // Reset fit when company changes
    const trackingRef = ref(rtdb, `/se-tracking/${company}`);
    const unsub = onValue(
      trackingRef,
      (snapshot) => {
        const data = snapshot.val();
        if (!data) { setExecutives([]); setLoading(false); return; }
        const list = Object.entries(data).map(([id, loc]) => {
          const lastUpdated = loc.lastUpdated || 0;
          const minutesAgo = (Date.now() - lastUpdated) / 60000;
          let status = loc.status || 'offline';

          if (status === 'gps_off') {
            // App reported the user turned GPS off. If that was a long time ago,
            // they've likely closed the app too — show as offline instead.
            if (minutesAgo > STALE_MIN) status = 'offline';
          } else if (status === 'active') {
            if (minutesAgo > STALE_MIN) status = 'stale';        // no fixes for 15m+
            else if (minutesAgo > IDLE_MIN) status = 'idle';     // no fixes for 5m+
          }

          return { _id: id, name: loc.name || 'Unknown', phone: loc.phone || '', latitude: loc.latitude, longitude: loc.longitude, speed: loc.speed, battery: loc.battery || null, charging: loc.charging || false, lastLocationUpdate: lastUpdated, status };
        });
        const order = { active: 0, idle: 1, stale: 2, gps_off: 3, offline: 4 };
        list.sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5));
        setExecutives(list);
        setConnected(true);
        setLoading(false);
      },
      () => { setConnected(false); setLoading(false); },
    );
    return () => unsub();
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
    if (!mapLoaded || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (!showDealers) {
      Object.values(dealerMarkersRef.current).forEach((m) => m.setMap(null));
      dealerMarkersRef.current = {};
      return;
    }

    dealers.forEach((dealer) => {
      if (dealerMarkersRef.current[dealer._id]) return;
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
      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="padding:4px 8px;font-size:12px;"><strong>${dealer.name}</strong><br/><span style="color:#64748b">${dealer.location.formattedAddress || dealer.address || ''}</span></div>`,
      });
      marker.addListener('click', () => infoWindow.open(map, marker));
      dealerMarkersRef.current[dealer._id] = marker;
    });
  }, [showDealers, dealers, mapLoaded]);

  // Update markers
  useEffect(() => {
    if (!mapLoaded || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const visible = selectedExec
      ? executives.filter((e) => e._id === selectedExec._id && e.latitude && e.longitude)
      : executives.filter((e) => e.latitude && e.longitude);
    // When no exec selected, show ALL with coordinates (including idle/lost — they just show dimmed)

    const visibleIds = new Set(visible.map((e) => e._id));
    Object.keys(markersRef.current).forEach((id) => {
      if (!visibleIds.has(id)) { markersRef.current[id].setMap(null); delete markersRef.current[id]; }
    });

    const bounds = new window.google.maps.LatLngBounds();
    visible.forEach((exec) => {
      const newPos = new window.google.maps.LatLng(exec.latitude, exec.longitude);
      const isSelected = selectedExec?._id === exec._id;
      const pin = makeExecPin(exec.name, exec.status, isSelected);
      const iconObj = {
        url: pin.url,
        scaledSize: new window.google.maps.Size(pin.w, pin.h),
        anchor: new window.google.maps.Point(pin.w / 2, pin.h), // tip of pin
        labelOrigin: new window.google.maps.Point(pin.w / 2, pin.h),
      };

      if (markersRef.current[exec._id]) {
        const marker = markersRef.current[exec._id];
        const start = marker.getPosition();
        if (start) {
          const sLat = start.lat(), sLng = start.lng(), eLat = newPos.lat(), eLng = newPos.lng();
          if (Math.abs(sLat - eLat) > 0.00001 || Math.abs(sLng - eLng) > 0.00001) {
            const startTime = Date.now();
            const step = () => {
              const p = Math.min((Date.now() - startTime) / 1000, 1);
              const ease = 1 - Math.pow(1 - p, 3);
              marker.setPosition({ lat: sLat + (eLat - sLat) * ease, lng: sLng + (eLng - sLng) * ease });
              if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          }
        }
        marker.setIcon(iconObj);
        marker.setZIndex(isSelected ? 1000 : 10);
      } else {
        const marker = new window.google.maps.Marker({
          position: newPos, map, title: exec.name, icon: iconObj, zIndex: isSelected ? 1000 : 10,
        });
        marker.addListener('click', () => setSelectedExec(exec));
        markersRef.current[exec._id] = marker;
      }
      bounds.extend(newPos);
    });

    // ── Camera control: do NOT re-fit on every location ping (that made the map jump) ──
    if (selectedExec) {
      // Pan to the selected exec only when the selection changes (then let admin pan freely)
      if (lastSelIdRef.current !== selectedExec._id && visible[0]) {
        map.panTo({ lat: visible[0].latitude, lng: visible[0].longitude });
        if (map.getZoom() < 14) map.setZoom(16);
        lastSelIdRef.current = selectedExec._id;
      }
    } else {
      lastSelIdRef.current = null;
      // Auto-fit the "all" view only once; afterwards the admin's pan/zoom is preserved
      if (!didFitAllRef.current && visible.length > 0) {
        if (visible.length === 1) { map.setCenter({ lat: visible[0].latitude, lng: visible[0].longitude }); map.setZoom(15); }
        else { map.fitBounds(bounds); }
        didFitAllRef.current = true;
      }
    }
  }, [executives, selectedExec, mapLoaded]);

  // Manually re-fit all executives into view
  const recenterAll = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts = executives.filter((e) => e.latitude && e.longitude && e.status !== 'offline');
    if (pts.length === 0) return;
    if (pts.length === 1) { map.setCenter({ lat: pts[0].latitude, lng: pts[0].longitude }); map.setZoom(15); return; }
    const bounds = new window.google.maps.LatLngBounds();
    pts.forEach((e) => bounds.extend(new window.google.maps.LatLng(e.latitude, e.longitude)));
    map.fitBounds(bounds);
  };

  // ── Trail (breadcrumb) for the selected executive ──
  useEffect(() => {
    // clear any existing trail drawing
    const clearTrail = () => {
      if (trailLineRef.current) { trailLineRef.current.setMap(null); trailLineRef.current = null; }
      trailDotsRef.current.forEach((d) => d.setMap(null));
      trailDotsRef.current = [];
    };

    if (!mapLoaded || !mapInstanceRef.current || !showTrail || !selectedExec || !company) {
      clearTrail();
      trailFitKeyRef.current = null;
      if (!showTrail) { setTrailKm(0); setTrailPoints(0); setTrailData([]); }
      return;
    }

    const map = mapInstanceRef.current;
    // Read trail from ALL company paths (SE may have logged into any company)
    const ALL_COMPANIES = ['jain-impex', 'ridhi', 'shree-jain-impex'];
    const histRefs = ALL_COMPANIES.map(c => ref(rtdb, `/se-tracking-history/${c}/${selectedExec._id}/${trailDate}`));
    
    const mergedData = {};
    let loadedCount = 0;
    let drawn = false;

    const processData = () => {
      // Clear any existing trail before re-drawing
      if (trailLineRef.current) { trailLineRef.current.setMap(null); trailLineRef.current = null; }
      trailDotsRef.current.forEach((d) => d.setMap(null));
      trailDotsRef.current = [];

      const allPoints = Object.values(mergedData);
      if (allPoints.length === 0) { setTrailKm(0); setTrailPoints(0); setTrailData([]); return; }
      
      const raw = allPoints.sort((a, b) => (a.t || 0) - (b.t || 0));
      const points = raw.map((p) => ({ lat: p.lat, lng: p.lng }));
      if (points.length === 0) { setTrailKm(0); setTrailPoints(0); setTrailData([]); return; }

      let km = 0;
      for (let i = 1; i < points.length; i++) km += distKm(points[i - 1], points[i]);
      setTrailKm(parseFloat(km.toFixed(2)));
      setTrailPoints(points.length);
      setTrailData(raw);

      // polyline
      trailLineRef.current = new window.google.maps.Polyline({
        path: points, geodesic: true, strokeColor: '#3b82f6', strokeOpacity: 0.85, strokeWeight: 4, map,
        icons: [{ icon: { path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 3, strokeColor: '#1d4ed8' }, offset: '100%', repeat: '150px' }],
        zIndex: 500,
      });

      const mk = (p, color, title) => {
        const m = new window.google.maps.Marker({
          position: p, map, title,
          icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 },
          zIndex: 600,
        });
        trailDotsRef.current.push(m);
        return m;
      };
      mk(points[0], '#10b981', 'Start');
      mk(points[points.length - 1], '#ef4444', 'Latest');

      const fitKey = `${selectedExec._id}|${trailDate}`;
      if (trailFitKeyRef.current !== fitKey) {
        const b = new window.google.maps.LatLngBounds();
        points.forEach((p) => b.extend(p));
        map.fitBounds(b);
        trailFitKeyRef.current = fitKey;
      }
    };

    const unsubs = histRefs.map(histRef => onValue(histRef, (snap) => {
      const data = snap.val();
      if (data) {
        Object.entries(data).forEach(([key, val]) => {
          if (val && typeof val.lat === 'number' && typeof val.lng === 'number') {
            mergedData[key] = val;
          }
        });
      }
      loadedCount++;
      // Only draw once all 3 company paths have responded
      if (loadedCount >= ALL_COMPANIES.length) {
        processData();
        drawn = true;
      }
    }));

    return () => { unsubs.forEach(u => u()); clearTrail(); };
  }, [showTrail, selectedExec, trailDate, company, mapLoaded]);

  // Reset replay when the exec/date changes
  useEffect(() => { setReplayIdx(0); setPlaying(false); }, [selectedExec?._id, trailDate]);

  // ── Analysis: idle stops + day summary, derived from the trail ──
  const analysis = useMemo(() => {
    if (!trailData.length) return null;
    const STOP_RADIUS_M = 45, STOP_MIN = 5;
    const stops = [];
    let i = 0;
    while (i < trailData.length) {
      let j = i + 1;
      while (j < trailData.length && distKm(trailData[i], trailData[j]) * 1000 <= STOP_RADIUS_M) j++;
      const durMin = (trailData[j - 1].t - trailData[i].t) / 60000;
      if (durMin >= STOP_MIN && j - i >= 2) {
        const seg = trailData.slice(i, j);
        stops.push({
          lat: seg.reduce((s, p) => s + p.lat, 0) / seg.length,
          lng: seg.reduce((s, p) => s + p.lng, 0) / seg.length,
          minutes: Math.round(durMin),
        });
        i = j;
      } else { i++; }
    }
    const firstT = trailData[0].t, lastT = trailData[trailData.length - 1].t;
    const activeMin = Math.max(0, Math.round((lastT - firstT) / 60000));
    const idleMin = stops.reduce((s, x) => s + x.minutes, 0);
    return { stops, firstT, lastT, activeMin, idleMin, movingMin: Math.max(0, activeMin - idleMin) };
  }, [trailData]);

  // Draw idle-stop circles on the map
  useEffect(() => {
    stopMarkersRef.current.forEach((m) => m.setMap(null));
    stopMarkersRef.current = [];
    const map = mapInstanceRef.current;
    if (!map || !showTrail || !analysis) return;
    analysis.stops.forEach((s) => {
      const circle = new window.google.maps.Circle({
        map, center: { lat: s.lat, lng: s.lng },
        radius: 35, fillColor: '#f59e0b', fillOpacity: 0.25, strokeColor: '#f59e0b', strokeWeight: 1.5, zIndex: 300,
      });
      const lbl = new window.google.maps.Marker({
        position: { lat: s.lat, lng: s.lng }, map, zIndex: 320,
        label: { text: `⏱ ${s.minutes}m`, fontSize: '10px', fontWeight: '700', color: '#92400e' },
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 0, fillOpacity: 0, strokeOpacity: 0 },
      });
      stopMarkersRef.current.push(circle, lbl);
    });
  }, [analysis, showTrail, mapLoaded]);

  // Replay playhead marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !showTrail || trailData.length === 0) {
      if (replayMarkerRef.current) { replayMarkerRef.current.setMap(null); replayMarkerRef.current = null; }
      return;
    }
    const pt = trailData[Math.min(replayIdx, trailData.length - 1)];
    if (!pt) return;
    if (!replayMarkerRef.current) {
      replayMarkerRef.current = new window.google.maps.Marker({
        map, zIndex: 2000,
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: '#2563eb', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 },
      });
    }
    replayMarkerRef.current.setPosition({ lat: pt.lat, lng: pt.lng });
  }, [replayIdx, trailData, showTrail, mapLoaded]);

  // Replay play/pause timer
  useEffect(() => {
    if (!playing) { clearInterval(replayTimerRef.current); return; }
    replayTimerRef.current = setInterval(() => {
      setReplayIdx((i) => {
        if (i >= trailData.length - 1) { setPlaying(false); return i; }
        return i + 1;
      });
    }, 250);
    return () => clearInterval(replayTimerRef.current);
  }, [playing, trailData.length]);

  // ── Dealer visits for selected exec + date (overlay + coverage) ──
  useEffect(() => {
    if (!selectedExec || !company) { setVisits([]); return; }
    (async () => {
      try {
        const token = sessionStorage.getItem('token');
        const res = await fetch(
          `${apiService.axios.defaults.baseURL}/se/dealer-visits/all?userId=${selectedExec._id}&date=${trailDate}&limit=500`,
          { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
        );
        const data = await res.json();
        if (res.ok && data.success) setVisits(data.data || []);
        else setVisits([]);
      } catch { setVisits([]); }
    })();
  }, [selectedExec, trailDate, company]);

  // Assigned dealer count for coverage (dealers whose salesExecutiveId = this SE)
  useEffect(() => {
    if (!selectedExec) { setAssignedCount(0); return; }
    (async () => {
      try {
        const res = await apiService.axios.get('/dealers', { params: { limit: 5000 } });
        const all = res?.dealers || res?.data || [];
        const seId = selectedExec._id;
        const count = (Array.isArray(all) ? all : []).filter((d) => {
          const sid = typeof d.salesExecutiveId === 'object' ? d.salesExecutiveId?._id : d.salesExecutiveId;
          return String(sid) === String(seId);
        }).length;
        setAssignedCount(count);
      } catch { setAssignedCount(0); }
    })();
  }, [selectedExec]);

  // Draw dealer-visit markers on the map (only when trail is shown)
  useEffect(() => {
    visitMarkersRef.current.forEach((m) => m.setMap(null));
    visitMarkersRef.current = [];
    const map = mapInstanceRef.current;
    if (!map || !showTrail || !visits.length) return;
    visits.forEach((v, idx) => {
      const c = v.inLocation?.coordinates;
      if (!c || (!c[0] && !c[1])) return;
      const marker = new window.google.maps.Marker({
        position: { lat: c[1], lng: c[0] }, map, zIndex: 400,
        label: { text: String(idx + 1), color: '#fff', fontSize: '10px', fontWeight: '700' },
        icon: {
          url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="26" height="34" viewBox="0 0 26 34"><path d="M13 0C5.8 0 0 5.8 0 13c0 9.6 13 21 13 21s13-11.4 13-21C26 5.8 20.2 0 13 0z" fill="#0ea5e9"/></svg>`)}`,
          scaledSize: new window.google.maps.Size(26, 34),
          anchor: new window.google.maps.Point(13, 34),
          labelOrigin: new window.google.maps.Point(13, 12),
        },
      });
      const info = new window.google.maps.InfoWindow({
        content: `<div style="padding:4px 8px;font-size:12px;max-width:200px;"><strong>${idx + 1}. ${v.dealer?.name || 'Dealer'}</strong><br/><span style="color:#64748b">${v.checkInAt ? new Date(v.checkInAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}${v.checkOutAt ? ' → ' + new Date(v.checkOutAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>`,
      });
      marker.addListener('click', () => info.open(map, marker));
      visitMarkersRef.current.push(marker);
    });
  }, [visits, showTrail, mapLoaded]);

  const coverage = useMemo(() => {
    const visitedIds = new Set(
      visits.map((v) => (typeof v.dealer === 'object' ? v.dealer?._id : v.dealer)).filter(Boolean)
    );
    return { visited: visitedIds.size, assigned: assignedCount };
  }, [visits, assignedCount]);

  const fmtClock = (ts) => ts ? new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
  const fmtMins = (m) => m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;

  const formatTime = (ts) => {
    if (!ts) return 'Never';
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
  };

  const activeCount = executives.filter((e) => e.status === 'active').length;
  const issuesCount = executives.filter((e) => e.status === 'gps_off' || e.status === 'stale').length;

  return (
    <div className="mx-auto max-w-7xl p-4">
      {/* Header matching DE style */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100">
          <Radio size={20} className="text-blue-600" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">SE Live Tracking</h2>
          <p className="text-xs text-slate-500">{connected ? 'Real-time via Firebase · person markers move live' : '⚠️ Disconnected'}</p>
        </div>
        <button onClick={() => window.location.reload()} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
          Refresh
        </button>
      </div>

      {/* Stat cards matching DE */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">On Field</p>
              <p className="text-2xl font-bold text-emerald-600">{activeCount}</p>
            </div>
            <Users size={20} className="text-emerald-400" />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Online</p>
              <p className="text-2xl font-bold text-blue-600">{executives.length}</p>
            </div>
            {connected ? <Wifi size={20} className="text-blue-400" /> : <WifiOff size={20} className="text-red-400" />}
          </div>
        </div>
        <div className={`rounded-2xl border bg-white p-3 shadow-sm ${issuesCount > 0 ? 'border-rose-300' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Location Off / Lost</p>
              <p className={`text-2xl font-bold ${issuesCount > 0 ? 'text-rose-600' : 'text-slate-300'}`}>{issuesCount}</p>
            </div>
            <MapPinOff size={20} className={issuesCount > 0 ? 'text-rose-400' : 'text-slate-300'} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Selected</p>
              <p className="text-sm font-bold text-orange-600 truncate">{selectedLive?.name || '—'}</p>
              {selectedLive && <p className="text-[10px] text-slate-400">{formatTime(selectedLive.lastLocationUpdate)}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Dealer pins toggle */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setShowDealers(!showDealers)}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${showDealers ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
        >
          <Store size={14} />
          {showDealers ? `Dealers on map (${dealers.length})` : 'Show Dealers on Map'}
        </button>
        <button
          type="button"
          onClick={recenterAll}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
        >
          <Navigation size={14} /> Fit All
        </button>

        {/* Trail toggle — needs an executive selected */}
        <button
          type="button"
          disabled={!selectedExec}
          onClick={() => setShowTrail((p) => !p)}
          title={!selectedExec ? 'Select an executive first' : 'Show today\'s travel path'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
            !selectedExec ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
            : showTrail ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
        >
          <Route size={14} /> {showTrail ? 'Trail On' : 'Show Trail'}
        </button>

        {showTrail && selectedExec && (
          <>
            <input
              type="date"
              value={trailDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setTrailDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 outline-none"
            />
            <span className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white">
              {trailKm} km {trailPoints > 0 ? `· ${trailPoints} pts` : ''}
            </span>
          </>
        )}

        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Active</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Idle</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Lost</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> GPS off</span>
        </div>
      </div>

      {/* Day summary + coverage (when an exec's trail is shown) */}
      {showTrail && selectedExec && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-6">
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Distance</p><p className="text-base font-bold text-indigo-600">{trailKm} km</p></div>
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Active Time</p><p className="text-base font-bold text-slate-800">{analysis ? fmtMins(analysis.activeMin) : '—'}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Moving</p><p className="text-base font-bold text-emerald-600">{analysis ? fmtMins(analysis.movingMin) : '—'}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Idle</p><p className="text-base font-bold text-amber-600">{analysis ? fmtMins(analysis.idleMin) : '—'}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Dealers Visited</p><p className="text-base font-bold text-sky-600">{coverage.visited}{coverage.assigned ? ` / ${coverage.assigned}` : ''}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-slate-400">Window</p><p className="text-xs font-bold text-slate-700">{analysis ? `${fmtClock(analysis.firstT)}–${fmtClock(analysis.lastT)}` : '—'}</p></div>
        </div>
      )}

      {/* Replay controls */}
      {showTrail && selectedExec && trailData.length > 1 && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <button
            onClick={() => { if (replayIdx >= trailData.length - 1) setReplayIdx(0); setPlaying((p) => !p); }}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            {playing ? '⏸ Pause' : '▶ Replay'}
          </button>
          <input
            type="range" min={0} max={trailData.length - 1} value={replayIdx}
            onChange={(e) => { setPlaying(false); setReplayIdx(Number(e.target.value)); }}
            className="flex-1 accent-blue-600"
          />
          <span className="min-w-[64px] text-right text-xs font-semibold text-slate-600">
            {trailData[replayIdx] ? fmtClock(trailData[replayIdx].t) : '—'}
          </span>
        </div>
      )}

      {executives.length === 0 && !loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Users size={40} className="mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-600">No sales executives sharing location</p>
          <p className="text-sm text-slate-400 mt-1">They appear here when they start live tracking in their app</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Sidebar */}
          <div className="lg:col-span-4 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm max-h-[560px] overflow-y-auto">
            {selectedExec && (
              <button onClick={() => setSelectedExec(null)} className="w-full rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 mb-1 flex items-center justify-center gap-1">
                <Users size={12} /> Show All on Map
              </button>
            )}
            {executives.map((exec) => {
              const selected = selectedExec?._id === exec._id;
              const st = STATUS_STYLE[exec.status] || STATUS_STYLE.offline;
              return (
                <button key={exec._id} onClick={() => setSelectedExec(exec)} className={`w-full rounded-xl border p-3 text-left transition ${selected ? 'border-blue-300 bg-blue-50 shadow-sm' : 'border-slate-100 hover:bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{exec.name}</p>
                      <p className="text-xs text-slate-500">{exec.phone}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${st}`}>{STATUS_LABEL[exec.status] || exec.status}</span>
                      {exec.status === 'active' && <span className="text-[9px] text-emerald-600 font-medium">⚡ Live</span>}
                      {exec.status === 'gps_off' && <span className="text-[9px] text-rose-600 font-medium">📍 GPS off</span>}
                      {exec.status === 'stale' && <span className="text-[9px] text-orange-600 font-medium">⚠ No signal</span>}
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <p className="text-[10px] text-slate-400">
                      {exec.status === 'offline' || exec.status === 'gps_off' || exec.status === 'stale'
                        ? `Last seen ${formatTime(exec.lastLocationUpdate)}`
                        : `Updated ${formatTime(exec.lastLocationUpdate)}`}
                    </p>
                    <div className="flex items-center gap-2">
                      {exec.latitude && exec.longitude && MAP_CONFIG.OFFICE && (
                        <span className="text-[10px] font-medium text-blue-600">
                          📍 {distKm({ lat: MAP_CONFIG.OFFICE.lat, lng: MAP_CONFIG.OFFICE.lng }, { lat: exec.latitude, lng: exec.longitude }).toFixed(1)} km
                        </span>
                      )}
                      {exec.battery != null && (
                        <span className={`flex items-center gap-0.5 text-[10px] font-semibold ${exec.battery <= 15 ? 'text-rose-600' : exec.battery <= 30 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {exec.charging ? '⚡' : '🔋'} {exec.battery}%
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Map */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden relative" style={{ height: '560px' }}>
            <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
            {selectedLive && selectedLive.latitude && (
              <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-lg px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 text-sm">{selectedLive.name}</p>
                  <div className="flex items-center gap-3">
                    <a href={`tel:${selectedLive.phone}`} className="text-xs text-blue-600 flex items-center gap-1"><Phone size={11} /> {selectedLive.phone}</a>
                    {selectedLive.battery != null && (
                      <span className={`flex items-center gap-0.5 text-[11px] font-bold ${selectedLive.battery <= 15 ? 'text-rose-600' : selectedLive.battery <= 30 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {selectedLive.charging ? '⚡' : '🔋'} {selectedLive.battery}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2 py-1 text-xs font-bold ${STATUS_STYLE[selectedLive.status]}`}>
                    {selectedLive.status === 'active' ? '🟢 Live' : (STATUS_LABEL[selectedLive.status] || selectedLive.status)}
                  </span>
                  {selectedLive.phone && (
                    <a href={`https://wa.me/91${String(selectedLive.phone).replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer"
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-white flex items-center gap-1">
                      WhatsApp
                    </a>
                  )}
                  <a href={MAPS_URLS.getDirectionsUrl(selectedLive.latitude, selectedLive.longitude, selectedLive.name)} target="_blank" rel="noreferrer" className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white flex items-center gap-1">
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
