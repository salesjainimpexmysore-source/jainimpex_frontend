import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, Loader } from 'lucide-react';
import { mapsHelpers } from '../../config/maps.config';

/**
 * DealerDistanceCalculator - Calculate and display distance between two locations
 * @param {Object} fromLocation - Starting location {lat, lng, name}
 * @param {Object} dealer - Dealer object with location data
 * @param {Boolean} autoCalculate - Calculate distance on mount
 */
const DealerDistanceCalculator = ({ fromLocation, dealer, autoCalculate = true }) => {
  const [distance, setDistance] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (autoCalculate && fromLocation && dealer?.location?.coordinates) {
      calculateDistance();
    }
  }, [fromLocation, dealer, autoCalculate]);

  const calculateDistance = () => {
    if (!fromLocation?.lat || !fromLocation?.lng) {
      setError('Starting location not available');
      return;
    }

    if (!dealer?.location?.coordinates?.lat || !dealer?.location?.coordinates?.lng) {
      setError('Dealer location not available');
      return;
    }

    setIsCalculating(true);
    setError(null);

    try {
      const distanceKm = mapsHelpers.calculateDistance(
        fromLocation.lat,
        fromLocation.lng,
        dealer.location.coordinates.lat,
        dealer.location.coordinates.lng
      );

      setDistance(distanceKm);
    } catch (err) {
      console.error('Error calculating distance:', err);
      setError('Failed to calculate distance');
    } finally {
      setIsCalculating(false);
    }
  };

  if (error) {
    return (
      <div className="text-sm text-red-600 flex items-center gap-2">
        <MapPin size={14} />
        <span>{error}</span>
      </div>
    );
  }

  if (isCalculating) {
    return (
      <div className="text-sm text-gray-600 flex items-center gap-2">
        <Loader size={14} className="animate-spin" />
        <span>Calculating distance...</span>
      </div>
    );
  }

  if (distance === null) {
    return (
      <button
        onClick={calculateDistance}
        className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-2"
      >
        <Navigation size={14} />
        Calculate Distance
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <Navigation size={16} className="text-orange-500" />
        <span className="text-sm font-medium text-gray-700">
          Distance: <span className="text-orange-600">{mapsHelpers.formatDistance(distance)}</span>
        </span>
      </div>
      
      {fromLocation?.name && (
        <span className="text-xs text-gray-500">
          from {fromLocation.name}
        </span>
      )}
    </div>
  );
};

export default DealerDistanceCalculator;
