import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { mapsHelpers, MAP_CONFIG } from '../../config/maps.config';

/**
 * DealerLocationMap - Display dealer location on interactive map
 * @param {Object} dealer - Dealer object with location data
 * @param {Number} height - Map height in pixels (default: 400)
 * @param {Boolean} showDirections - Show "Get Directions" button
 */
const DealerLocationMap = ({ dealer, height = 400, showDirections = true }) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!dealer?.location?.coordinates?.lat || !dealer?.location?.coordinates?.lng) {
      setError('Location coordinates not available for this dealer');
      setIsLoading(false);
      return;
    }

    const initMap = async () => {
      try {
        setIsLoading(true);
        const maps = await mapsHelpers.loadGoogleMapsScript();

        const mapInstance = new maps.Map(mapRef.current, {
          center: {
            lat: dealer.location.coordinates.lat,
            lng: dealer.location.coordinates.lng,
          },
          zoom: 15,
          ...MAP_CONFIG.MAP_OPTIONS,
        });

        const marker = new maps.Marker({
          position: {
            lat: dealer.location.coordinates.lat,
            lng: dealer.location.coordinates.lng,
          },
          map: mapInstance,
          title: dealer.name,
          animation: maps.Animation.DROP,
        });

        // Info window
        const infoWindow = new maps.InfoWindow({
          content: `
            <div style="padding: 10px; max-width: 250px;">
              <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600;">${dealer.name}</h3>
              <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                <strong>Code:</strong> ${dealer.code}
              </p>
              <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                <strong>Contact:</strong> ${dealer.contactPerson}
              </p>
              <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                <strong>Phone:</strong> ${dealer.phone}
              </p>
              <p style="margin: 0; font-size: 12px; color: #888;">
                ${dealer.location.formattedAddress || dealer.address}
              </p>
            </div>
          `,
        });

        marker.addListener('click', () => {
          infoWindow.open(mapInstance, marker);
        });

        mapInstanceRef.current = mapInstance;
        markerRef.current = marker;
        setIsLoading(false);
      } catch (err) {
        console.error('Error loading map:', err);
        setError('Failed to load map');
        setIsLoading(false);
      }
    };

    initMap();

    return () => {
      if (markerRef.current) {
        markerRef.current.setMap(null);
      }
    };
  }, [dealer]);

  const handleGetDirections = () => {
    if (dealer?.location?.coordinates) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${dealer.location.coordinates.lat},${dealer.location.coordinates.lng}&destination_place_id=${dealer.location.placeId || ''}`;
      window.open(url, '_blank');
    }
  };

  const handleViewOnGoogleMaps = () => {
    if (dealer?.location?.coordinates) {
      const url = `https://www.google.com/maps/search/?api=1&query=${dealer.location.coordinates.lat},${dealer.location.coordinates.lng}&query_place_id=${dealer.location.placeId || ''}`;
      window.open(url, '_blank');
    }
  };

  if (error) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
        <MapPin className="mx-auto mb-2 text-yellow-600" size={32} />
        <p className="text-yellow-800 text-sm">{error}</p>
        <p className="text-yellow-600 text-xs mt-2">
          Address: {dealer?.address || 'Not available'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 bg-gray-100 flex items-center justify-center z-10 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-2"></div>
            <p className="text-gray-600 text-sm">Loading map...</p>
          </div>
        </div>
      )}
      
      <div
        ref={mapRef}
        style={{ width: '100%', height: `${height}px` }}
        className="rounded-lg shadow-md"
      />

      {showDirections && dealer?.location?.coordinates && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={handleGetDirections}
            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Navigation size={16} />
            Get Directions
          </button>
          <button
            onClick={handleViewOnGoogleMaps}
            className="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink size={16} />
            View on Google Maps
          </button>
        </div>
      )}

      {dealer?.location?.formattedAddress && (
        <div className="mt-2 text-xs text-gray-600 flex items-start gap-2">
          <MapPin size={14} className="mt-0.5 flex-shrink-0" />
          <span>{dealer.location.formattedAddress}</span>
        </div>
      )}
    </div>
  );
};

export default DealerLocationMap;
