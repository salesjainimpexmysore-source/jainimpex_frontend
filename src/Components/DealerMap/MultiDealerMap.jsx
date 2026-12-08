import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Layers, Filter } from 'lucide-react';
import { mapsHelpers, MAP_CONFIG } from '../../config/maps.config';

/**
 * MultiDealerMap - Display multiple dealers on a single map
 * @param {Array} dealers - Array of dealer objects with location data
 * @param {Object} centerLocation - Optional center point {lat, lng}
 * @param {Number} height - Map height in pixels (default: 500)
 * @param {Boolean} showFilters - Show dealer type filters
 */
const MultiDealerMap = ({ dealers = [], centerLocation, height = 500, showFilters = true }) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDealerTypes, setSelectedDealerTypes] = useState([]);
  const [dealerTypes, setDealerTypes] = useState([]);
  const [filteredDealers, setFilteredDealers] = useState(dealers);

  useEffect(() => {
    // Extract unique dealer types
    const types = [...new Set(dealers.map(d => d.dealerType).filter(Boolean))];
    setDealerTypes(types);
    setSelectedDealerTypes(types);
  }, [dealers]);

  useEffect(() => {
    // Filter dealers based on selected types
    if (selectedDealerTypes.length === 0) {
      setFilteredDealers([]);
    } else {
      setFilteredDealers(
        dealers.filter(d => selectedDealerTypes.includes(d.dealerType))
      );
    }
  }, [selectedDealerTypes, dealers]);

  useEffect(() => {
    const dealersWithLocation = filteredDealers.filter(
      d => d.location?.coordinates?.lat && d.location?.coordinates?.lng
    );

    if (dealersWithLocation.length === 0) {
      setError('No dealers with location data available');
      setIsLoading(false);
      return;
    }

    const initMap = async () => {
      try {
        setIsLoading(true);
        const maps = await mapsHelpers.loadGoogleMapsScript();

        // Calculate center and bounds
        let center;
        if (centerLocation?.lat && centerLocation?.lng) {
          center = centerLocation;
        } else {
          const bounds = mapsHelpers.calculateBounds(
            dealersWithLocation.map(d => ({
              lat: d.location.coordinates.lat,
              lng: d.location.coordinates.lng,
            }))
          );
          center = {
            lat: (bounds.north + bounds.south) / 2,
            lng: (bounds.east + bounds.west) / 2,
          };
        }

        const mapInstance = new maps.Map(mapRef.current, {
          center,
          zoom: 10,
          ...MAP_CONFIG.MAP_OPTIONS,
        });

        // Clear existing markers
        markersRef.current.forEach(marker => marker.setMap(null));
        markersRef.current = [];

        // Create markers for each dealer
        const markers = dealersWithLocation.map((dealer, index) => {
          const marker = new maps.Marker({
            position: {
              lat: dealer.location.coordinates.lat,
              lng: dealer.location.coordinates.lng,
            },
            map: mapInstance,
            title: dealer.name,
            label: {
              text: `${index + 1}`,
              color: 'white',
              fontSize: '12px',
              fontWeight: 'bold',
            },
            animation: maps.Animation.DROP,
          });

          const infoWindow = new maps.InfoWindow({
            content: `
              <div style="padding: 10px; max-width: 250px;">
                <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600;">${dealer.name}</h3>
                <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                  <strong>Code:</strong> ${dealer.code}
                </p>
                <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                  <strong>Type:</strong> ${dealer.dealerType}
                </p>
                <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                  <strong>Contact:</strong> ${dealer.contactPerson}
                </p>
                <p style="margin: 0 0 4px 0; font-size: 13px; color: #666;">
                  <strong>Phone:</strong> ${dealer.phone}
                </p>
                <p style="margin: 0 0 8px 0; font-size: 12px; color: #888;">
                  ${dealer.location.formattedAddress || dealer.address}
                </p>
                <a 
                  href="https://www.google.com/maps/dir/?api=1&destination=${dealer.location.coordinates.lat},${dealer.location.coordinates.lng}" 
                  target="_blank"
                  style="display: inline-block; background: #EF7F1B; color: white; padding: 6px 12px; border-radius: 4px; text-decoration: none; font-size: 12px;"
                >
                  Get Directions
                </a>
              </div>
            `,
          });

          marker.addListener('click', () => {
            infoWindow.open(mapInstance, marker);
          });

          return marker;
        });

        markersRef.current = markers;

        // Fit bounds to show all markers
        if (dealersWithLocation.length > 1) {
          const bounds = new maps.LatLngBounds();
          dealersWithLocation.forEach(dealer => {
            bounds.extend({
              lat: dealer.location.coordinates.lat,
              lng: dealer.location.coordinates.lng,
            });
          });
          mapInstance.fitBounds(bounds);
        }

        mapInstanceRef.current = mapInstance;
        setIsLoading(false);
        setError(null);
      } catch (err) {
        console.error('Error loading map:', err);
        setError('Failed to load map');
        setIsLoading(false);
      }
    };

    initMap();

    return () => {
      markersRef.current.forEach(marker => marker.setMap(null));
    };
  }, [filteredDealers, centerLocation]);

  const toggleDealerType = (type) => {
    setSelectedDealerTypes(prev => {
      if (prev.includes(type)) {
        return prev.filter(t => t !== type);
      } else {
        return [...prev, type];
      }
    });
  };

  const selectAllTypes = () => {
    setSelectedDealerTypes(dealerTypes);
  };

  const clearAllTypes = () => {
    setSelectedDealerTypes([]);
  };

  const dealersWithLocation = filteredDealers.filter(
    d => d.location?.coordinates?.lat && d.location?.coordinates?.lng
  );

  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Layers className="text-orange-500" size={20} />
          Dealers Map
        </h3>
        <span className="text-sm text-gray-600">
          Showing {dealersWithLocation.length} of {dealers.length} dealers
        </span>
      </div>

      {showFilters && dealerTypes.length > 0 && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Filter size={14} />
              Filter by Dealer Type
            </label>
            <div className="flex gap-2">
              <button
                onClick={selectAllTypes}
                className="text-xs text-blue-600 hover:text-blue-700"
              >
                Select All
              </button>
              <button
                onClick={clearAllTypes}
                className="text-xs text-red-600 hover:text-red-700"
              >
                Clear All
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {dealerTypes.map(type => (
              <button
                key={type}
                onClick={() => toggleDealerType(type)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  selectedDealerTypes.includes(type)
                    ? 'bg-orange-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      )}

      {error ? (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <MapPin className="mx-auto mb-2 text-yellow-600" size={32} />
          <p className="text-yellow-800 text-sm">{error}</p>
        </div>
      ) : (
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
        </div>
      )}

      {dealersWithLocation.length > 0 && (
        <div className="mt-3 text-xs text-gray-600">
          <MapPin size={12} className="inline mr-1" />
          Click on markers to view dealer details and get directions
        </div>
      )}
    </div>
  );
};

export default MultiDealerMap;
