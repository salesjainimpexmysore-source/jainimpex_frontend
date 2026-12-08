/**
 * Google Maps Configuration for Web App
 * API Key and Maps settings for the CRM Delivery Management
 */

export const GOOGLE_MAPS_API_KEY = 'AIzaSyB_CAWYRZF_IfAUMsPDSRc_BEL-6TTgJFY';

// Map configuration
export const MAP_CONFIG = {
  // Office location (Jain Impex, Mysuru)
  OFFICE: {
    lat: 12.304584057798053,
    lng: 76.70861831703058,
    name: 'Jain Impex Office',
    address: 'Devegowda Circle, Bannur Rd, Naranahalli, Mysuru 570038',
  },

  // Default map center (Mysuru - office area)
  DEFAULT_CENTER: {
    lat: 12.304584,
    lng: 76.708618,
  },
  
  // Default zoom level
  DEFAULT_ZOOM: 12,
  
  // Map options
  MAP_OPTIONS: {
    zoomControl: true,
    mapTypeControl: true,
    scaleControl: true,
    streetViewControl: true,
    rotateControl: true,
    fullscreenControl: true,
  },
  
  // Tracking settings
  TRACKING_REFRESH_INTERVAL: 10000, // 10 seconds
  
  // Route settings
  ROUTE_COLOR: '#EF7F1B',
  ROUTE_WEIGHT: 4,
  ROUTE_OPACITY: 0.8,
  
  // Marker settings
  MARKER_ICONS: {
    executive: {
      url: 'http://maps.google.com/mapfiles/ms/icons/orange-dot.png',
      scaledSize: { width: 40, height: 40 },
    },
    delivery: {
      url: 'http://maps.google.com/mapfiles/ms/icons/green-dot.png',
      scaledSize: { width: 32, height: 32 },
    },
    current: {
      url: 'http://maps.google.com/mapfiles/ms/icons/blue-dot.png',
      scaledSize: { width: 32, height: 32 },
    },
    completed: {
      url: 'http://maps.google.com/mapfiles/ms/icons/grey-dot.png',
      scaledSize: { width: 32, height: 32 },
    },
  },
};

// Google Maps API URLs
export const MAPS_URLS = {
  // Google Maps JavaScript API
  MAPS_JS_API: `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=geometry,drawing`,
  
  // Embed API
  getEmbedUrl: (lat, lng, zoom = 15) => {
    return `https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_API_KEY}&q=${lat},${lng}&zoom=${zoom}`;
  },
  
  // Directions URL (opens in new tab)
  getDirectionsUrl: (lat, lng, label = '') => {
    const destination = label ? `${label}@${lat},${lng}` : `${lat},${lng}`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  },
  
  // Place search URL
  getPlaceSearchUrl: (query) => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  },
  
  // Static map URL
  getStaticMapUrl: (lat, lng, zoom = 15, width = 600, height = 400) => {
    return `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=${zoom}&size=${width}x${height}&markers=color:red%7C${lat},${lng}&key=${GOOGLE_MAPS_API_KEY}`;
  },
  
  // Geocoding API URL
  getGeocodingUrl: (address) => {
    return `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_MAPS_API_KEY}`;
  },
  
  // Reverse Geocoding API URL
  getReverseGeocodingUrl: (lat, lng) => {
    return `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_MAPS_API_KEY}`;
  },
  
  // Distance Matrix API URL
  getDistanceMatrixUrl: (origins, destinations) => {
    const originsStr = origins.map(o => `${o.lat},${o.lng}`).join('|');
    const destinationsStr = destinations.map(d => `${d.lat},${d.lng}`).join('|');
    return `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originsStr}&destinations=${destinationsStr}&key=${GOOGLE_MAPS_API_KEY}`;
  },
  
  // Directions API URL
  getDirectionsApiUrl: (origin, destination, waypoints = []) => {
    let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&key=${GOOGLE_MAPS_API_KEY}`;
    if (waypoints.length > 0) {
      const waypointsStr = waypoints.map(w => `${w.lat},${w.lng}`).join('|');
      url += `&waypoints=optimize:true|${waypointsStr}`;
    }
    return url;
  },
};

// ─── Single shared promise for Google Maps loading ────────────────────────────
let _mapsPromise = null;

// Helper functions
export const mapsHelpers = {
  // Load Google Maps script — single shared loader, never loads twice
  loadGoogleMapsScript: () => {
    // Already loaded and ready
    if (window.google?.maps) {
      return Promise.resolve(window.google.maps);
    }

    // Re-use in-flight promise (prevents multiple script tags)
    if (_mapsPromise) return _mapsPromise;

    _mapsPromise = new Promise((resolve, reject) => {
      // Script already in DOM (e.g. from DealerMaster or hot-reload)
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
      if (existing) {
        const poll = setInterval(() => {
          if (window.google?.maps) {
            clearInterval(poll);
            resolve(window.google.maps);
          }
        }, 100);
        setTimeout(() => { clearInterval(poll); _mapsPromise = null; reject(new Error('Timed out waiting for Google Maps')); }, 15000);
        return;
      }

      // Fresh inject — ONE script, ONE callback
      const callbackName = '__onGoogleMapsReady__';
      window[callbackName] = () => {
        delete window[callbackName];
        resolve(window.google.maps);
      };

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places,geometry,drawing&callback=${callbackName}&loading=async`;
      script.async = true;
      script.defer = true;
      script.onerror = () => { _mapsPromise = null; delete window[callbackName]; reject(new Error('Failed to load Google Maps script')); };
      document.head.appendChild(script);
    });

    return _mapsPromise;
  },
  
  // Calculate distance between two points (Haversine formula)
  calculateDistance: (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the Earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c; // Distance in km
    return distance;
  },
  
  // Format distance for display
  formatDistance: (distanceInKm) => {
    if (distanceInKm < 1) {
      return `${Math.round(distanceInKm * 1000)} m`;
    }
    return `${distanceInKm.toFixed(2)} km`;
  },
  
  // Geocode address to coordinates
  geocodeAddress: async (address) => {
    try {
      const url = MAPS_URLS.getGeocodingUrl(address);
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        return {
          lat: location.lat,
          lng: location.lng,
          formattedAddress: data.results[0].formatted_address,
          addressComponents: data.results[0].address_components,
        };
      }
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    }
  },
  
  // Reverse geocode coordinates to address
  reverseGeocode: async (lat, lng) => {
    try {
      const url = MAPS_URLS.getReverseGeocodingUrl(lat, lng);
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.results.length > 0) {
        return {
          formattedAddress: data.results[0].formatted_address,
          addressComponents: data.results[0].address_components,
        };
      }
      return null;
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return null;
    }
  },
  
  // Get distance matrix
  getDistanceMatrix: async (origins, destinations) => {
    try {
      const url = MAPS_URLS.getDistanceMatrixUrl(origins, destinations);
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK') {
        return data.rows.map((row, i) => ({
          origin: origins[i],
          destinations: row.elements.map((element, j) => ({
            destination: destinations[j],
            distance: element.distance,
            duration: element.duration,
            status: element.status,
          })),
        }));
      }
      return null;
    } catch (error) {
      console.error('Distance matrix error:', error);
      return null;
    }
  },
  
  // Calculate bounds for multiple markers
  calculateBounds: (locations) => {
    if (locations.length === 0) return null;
    
    let minLat = locations[0].lat;
    let maxLat = locations[0].lat;
    let minLng = locations[0].lng;
    let maxLng = locations[0].lng;
    
    locations.forEach(loc => {
      minLat = Math.min(minLat, loc.lat);
      maxLat = Math.max(maxLat, loc.lat);
      minLng = Math.min(minLng, loc.lng);
      maxLng = Math.max(maxLng, loc.lng);
    });
    
    return {
      north: maxLat,
      south: minLat,
      east: maxLng,
      west: minLng,
    };
  },
};

export default {
  GOOGLE_MAPS_API_KEY,
  MAP_CONFIG,
  MAPS_URLS,
  mapsHelpers,
};
