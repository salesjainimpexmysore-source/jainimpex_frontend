import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, Search, Filter } from 'lucide-react';
import { mapsHelpers } from '../../config/maps.config';

/**
 * NearbyDealersFinder - Find and display dealers within a radius
 * @param {Array} dealers - Array of dealer objects
 * @param {Object} centerLocation - Center point {lat, lng, name}
 * @param {Number} defaultRadius - Default search radius in km
 */
const NearbyDealersFinder = ({ dealers, centerLocation, defaultRadius = 10 }) => {
  const [radius, setRadius] = useState(defaultRadius);
  const [nearbyDealers, setNearbyDealers] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [sortBy, setSortBy] = useState('distance'); // distance, name

  useEffect(() => {
    if (centerLocation && dealers?.length > 0) {
      findNearbyDealers();
    }
  }, [centerLocation, dealers, radius]);

  const findNearbyDealers = () => {
    if (!centerLocation?.lat || !centerLocation?.lng) {
      return;
    }

    setIsSearching(true);

    try {
      const dealersWithDistance = dealers
        .filter(dealer => dealer.location?.coordinates?.lat && dealer.location?.coordinates?.lng)
        .map(dealer => {
          const distance = mapsHelpers.calculateDistance(
            centerLocation.lat,
            centerLocation.lng,
            dealer.location.coordinates.lat,
            dealer.location.coordinates.lng
          );

          return {
            ...dealer,
            distance,
          };
        })
        .filter(dealer => dealer.distance <= radius)
        .sort((a, b) => {
          if (sortBy === 'distance') {
            return a.distance - b.distance;
          } else if (sortBy === 'name') {
            return a.name.localeCompare(b.name);
          }
          return 0;
        });

      setNearbyDealers(dealersWithDistance);
    } catch (error) {
      console.error('Error finding nearby dealers:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleGetDirections = (dealer) => {
    if (dealer?.location?.coordinates) {
      const url = `https://www.google.com/maps/dir/?api=1&origin=${centerLocation.lat},${centerLocation.lng}&destination=${dealer.location.coordinates.lat},${dealer.location.coordinates.lng}`;
      window.open(url, '_blank');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <MapPin className="text-orange-500" size={20} />
          Nearby Dealers
        </h3>
        {centerLocation?.name && (
          <span className="text-xs text-gray-500">from {centerLocation.name}</span>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1">
          <label className="block text-xs text-gray-600 mb-1">Search Radius (km)</label>
          <input
            type="number"
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            min="1"
            max="500"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs text-gray-600 mb-1">Sort By</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
          >
            <option value="distance">Distance</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {isSearching ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto mb-2"></div>
          <p className="text-sm text-gray-600">Searching...</p>
        </div>
      ) : nearbyDealers.length === 0 ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <Search className="mx-auto mb-2 text-gray-400" size={32} />
          <p className="text-sm text-gray-600">No dealers found within {radius}km</p>
          <p className="text-xs text-gray-500 mt-1">Try increasing the search radius</p>
        </div>
      ) : (
        <div>
          <div className="mb-3 text-sm text-gray-600">
            Found <span className="font-semibold text-orange-600">{nearbyDealers.length}</span> dealer(s) within {radius}km
          </div>
          
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {nearbyDealers.map((dealer, index) => (
              <div
                key={dealer._id}
                className="border border-gray-200 rounded-lg p-3 hover:border-orange-300 hover:bg-orange-50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-gray-500">#{index + 1}</span>
                      <h4 className="font-semibold text-gray-900">{dealer.name}</h4>
                    </div>
                    <p className="text-xs text-gray-600 mb-1">Code: {dealer.code}</p>
                    <p className="text-xs text-gray-600 mb-1">Contact: {dealer.contactPerson}</p>
                    <p className="text-xs text-gray-600 mb-2">Phone: {dealer.phone}</p>
                    
                    <div className="flex items-center gap-2 mb-2">
                      <Navigation size={14} className="text-orange-500" />
                      <span className="text-sm font-medium text-orange-600">
                        {mapsHelpers.formatDistance(dealer.distance)}
                      </span>
                    </div>

                    {dealer.location?.formattedAddress && (
                      <p className="text-xs text-gray-500 flex items-start gap-1">
                        <MapPin size={12} className="mt-0.5 flex-shrink-0" />
                        <span>{dealer.location.formattedAddress}</span>
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleGetDirections(dealer)}
                    className="ml-2 bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-lg text-xs flex items-center gap-1 transition-colors"
                    title="Get Directions"
                  >
                    <Navigation size={14} />
                    Directions
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default NearbyDealersFinder;
