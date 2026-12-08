import React, { useState, useEffect, useRef } from 'react';
import { Modal, Input, Button, message, Spin } from 'antd';
import { MapPin, Search, Navigation, X } from 'lucide-react';
import { mapsHelpers, MAP_CONFIG, GOOGLE_MAPS_API_KEY } from '../../config/maps.config';

// Add CSS for Google Places autocomplete dropdown
const style = document.createElement('style');
style.textContent = `
  .pac-container {
    z-index: 9999 !important;
    background-color: white !important;
    border: 1px solid #d9d9d9 !important;
    border-radius: 6px !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    margin-top: 4px !important;
  }
  
  .pac-item {
    padding: 10px 12px !important;
    border-bottom: 1px solid #f0f0f0 !important;
    cursor: pointer !important;
    font-size: 14px !important;
    line-height: 1.4 !important;
  }
  
  .pac-item:hover {
    background-color: #f5f5f5 !important;
  }
  
  .pac-item:last-child {
    border-bottom: none !important;
  }
  
  .pac-item-query {
    font-weight: 500 !important;
    color: #262626 !important;
  }
  
  .pac-matched {
    font-weight: 600 !important;
    color: #EF7F1B !important;
  }
  
  .pac-icon {
    margin-right: 8px !important;
  }
`;
if (!document.getElementById('google-places-autocomplete-style')) {
  style.id = 'google-places-autocomplete-style';
  document.head.appendChild(style);
}

/**
 * AddressMapPicker - Interactive map for selecting address with drag & drop
 * Click on address field → Map opens → Search or drag marker → Address auto-fills
 * 
 * @param {Boolean} visible - Modal visibility
 * @param {Function} onClose - Close modal callback
 * @param {Function} onSelect - Callback when location selected (location, formattedAddress)
 * @param {Object} initialLocation - Initial location {lat, lng, address}
 */
const AddressMapPicker = ({ visible, onClose, onSelect, initialLocation }) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const searchBoxRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [formattedAddress, setFormattedAddress] = useState('');
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (visible) {
      // Reset search input
      if (searchBoxRef.current) {
        searchBoxRef.current.value = '';
      }
      // Initialize map
      initializeMap();
    } else {
      // Clear state when modal closes
      setSelectedLocation(null);
      setFormattedAddress('');
      setSearchQuery('');
    }
  }, [visible]);

  const initializeMap = async () => {
    try {
      setIsLoading(true);
      
      // Clear search box
      if (searchBoxRef.current) {
        searchBoxRef.current.value = '';
      }
      
      const maps = await mapsHelpers.loadGoogleMapsScript();

      // Determine initial center
      let center = MAP_CONFIG.DEFAULT_CENTER;
      if (initialLocation?.lat && initialLocation?.lng) {
        center = {
          lat: initialLocation.lat,
          lng: initialLocation.lng,
        };
        setFormattedAddress(initialLocation.address || '');
      } else {
        // Reset for new dealer
        setFormattedAddress('');
        setSelectedLocation(null);
      }

      // Create map
      const mapInstance = new maps.Map(mapRef.current, {
        center,
        zoom: 15,
        ...MAP_CONFIG.MAP_OPTIONS,
        streetViewControl: true,
        mapTypeControl: true,
      });

      // Create draggable marker
      const marker = new maps.Marker({
        position: center,
        map: mapInstance,
        draggable: true,
        animation: maps.Animation.DROP,
        title: 'Drag me to adjust location',
      });

      // Info window
      const infoWindow = new maps.InfoWindow({
        content: '<div style="padding: 8px;">📍 Drag marker to select exact location</div>',
      });
      infoWindow.open(mapInstance, marker);

      // Handle marker drag end
      marker.addListener('dragend', async () => {
        const position = marker.getPosition();
        const lat = position.lat();
        const lng = position.lng();
        
        setSelectedLocation({ lat, lng });
        await reverseGeocodeLocation(lat, lng);
      });

      // Handle map click
      mapInstance.addListener('click', async (e) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        
        marker.setPosition({ lat, lng });
        setSelectedLocation({ lat, lng });
        await reverseGeocodeLocation(lat, lng);
      });

      // Create search box
      const input = searchBoxRef.current;
      const searchBox = new maps.places.SearchBox(input);
      
      // Bias search to map viewport
      mapInstance.addListener('bounds_changed', () => {
        searchBox.setBounds(mapInstance.getBounds());
      });

      // Handle place selection from search
      searchBox.addListener('places_changed', () => {
        const places = searchBox.getPlaces();
        
        if (places.length === 0) return;

        const place = places[0];
        
        if (!place.geometry || !place.geometry.location) {
          message.warning('No location found for this place');
          return;
        }

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();

        // Move map and marker to selected place
        mapInstance.setCenter({ lat, lng });
        mapInstance.setZoom(17);
        marker.setPosition({ lat, lng });

        setSelectedLocation({ lat, lng });
        setFormattedAddress(place.formatted_address || place.name);
        
        // Show info
        infoWindow.setContent(`
          <div style="padding: 8px; max-width: 200px;">
            <strong>${place.name || 'Selected Location'}</strong><br/>
            <small>${place.formatted_address || ''}</small>
          </div>
        `);
        infoWindow.open(mapInstance, marker);
      });

      mapInstanceRef.current = mapInstance;
      markerRef.current = marker;
      
      setSelectedLocation(center);
      setIsLoading(false);

    } catch (error) {
      console.error('Error initializing map:', error);
      message.error('Failed to load map');
      setIsLoading(false);
    }
  };

  const reverseGeocodeLocation = async (lat, lng) => {
    try {
      setIsReverseGeocoding(true);
      const result = await mapsHelpers.reverseGeocode(lat, lng);
      
      if (result?.formattedAddress) {
        setFormattedAddress(result.formattedAddress);
        
        // Update info window
        if (markerRef.current && mapInstanceRef.current) {
          const infoWindow = new window.google.maps.InfoWindow({
            content: `
              <div style="padding: 8px; max-width: 250px;">
                <strong>📍 Selected Location</strong><br/>
                <small>${result.formattedAddress}</small>
              </div>
            `,
          });
          infoWindow.open(mapInstanceRef.current, markerRef.current);
        }
      }
    } catch (error) {
      console.error('Reverse geocoding error:', error);
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  const handleConfirm = async () => {
    if (!selectedLocation) {
      message.warning('Please select a location on the map');
      return;
    }

    try {
      // Get detailed location data
      const result = await mapsHelpers.reverseGeocode(
        selectedLocation.lat,
        selectedLocation.lng
      );

      const locationData = {
        formattedAddress: formattedAddress || result?.formattedAddress || '',
        coordinates: {
          lat: selectedLocation.lat,
          lng: selectedLocation.lng,
        },
        addressComponents: result?.addressComponents || {},
      };

      onSelect(locationData);
      message.success('Location selected successfully!');
      onClose();
    } catch (error) {
      console.error('Error confirming location:', error);
      message.error('Failed to get location details');
    }
  };

  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      setIsLoading(true);
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          if (mapInstanceRef.current && markerRef.current) {
            mapInstanceRef.current.setCenter({ lat, lng });
            mapInstanceRef.current.setZoom(17);
            markerRef.current.setPosition({ lat, lng });
            
            setSelectedLocation({ lat, lng });
            await reverseGeocodeLocation(lat, lng);
          }
          setIsLoading(false);
          message.success('Current location detected!');
        },
        (error) => {
          console.error('Geolocation error:', error);
          message.error('Could not get your current location');
          setIsLoading(false);
        }
      );
    } else {
      message.error('Geolocation is not supported by your browser');
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MapPin style={{ color: '#EF7F1B' }} size={20} />
          <span>Select Address on Map</span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      width={900}
      style={{ top: 20 }}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="confirm"
          type="primary"
          onClick={handleConfirm}
          disabled={!selectedLocation}
          style={{ backgroundColor: '#EF7F1B', borderColor: '#EF7F1B' }}
        >
          Confirm Location
        </Button>,
      ]}
    >
      <div>
        {/* Instructions */}
        <div style={{ 
          marginBottom: 12, 
          padding: 12, 
          backgroundColor: '#e6f7ff', 
          border: '1px solid #91d5ff',
          borderRadius: 6 
        }}>
          <div style={{ fontSize: 13, color: '#0050b3' }}>
            <strong>How to use:</strong>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: 20 }}>
              <li>Search for an address in the search box</li>
              <li>Click anywhere on the map to place marker</li>
              <li>Drag the marker to adjust exact position</li>
              <li>Address will update automatically</li>
            </ul>
          </div>
        </div>

        {/* Search Box */}
        <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              ref={searchBoxRef}
              type="text"
              placeholder="Search for address, landmark, or place... (Press Enter)"
              style={{
                width: '100%',
                padding: '8px 12px 8px 36px',
                fontSize: '14px',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                outline: 'none',
                transition: 'all 0.3s',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#EF7F1B';
                e.target.style.boxShadow = '0 0 0 2px rgba(239, 127, 27, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d9d9d9';
                e.target.style.boxShadow = 'none';
              }}
            />
            <Search 
              size={16} 
              style={{ 
                position: 'absolute', 
                left: 12, 
                top: '50%', 
                transform: 'translateY(-50%)',
                color: '#8c8c8c'
              }} 
            />
          </div>
          <Button
            icon={<Navigation size={16} />}
            onClick={handleGetCurrentLocation}
            size="large"
            title="Use my current location"
          >
            My Location
          </Button>
        </div>

        {/* Selected Address Display */}
        {formattedAddress && (
          <div style={{ 
            marginBottom: 12, 
            padding: 10, 
            backgroundColor: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: 6,
            display: 'flex',
            alignItems: 'start',
            gap: 8
          }}>
            <MapPin size={16} style={{ color: '#52c41a', marginTop: 2, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: '#389e0d', fontWeight: 500, marginBottom: 4 }}>
                Selected Address:
              </div>
              <div style={{ fontSize: 13, color: '#262626' }}>
                {formattedAddress}
              </div>
              {selectedLocation && (
                <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 4 }}>
                  Coordinates: {selectedLocation.lat.toFixed(6)}, {selectedLocation.lng.toFixed(6)}
                </div>
              )}
            </div>
            {isReverseGeocoding && (
              <Spin size="small" />
            )}
          </div>
        )}

        {/* Map Container */}
        <div style={{ position: 'relative' }}>
          {isLoading && (
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
              borderRadius: 8,
            }}>
              <div style={{ textAlign: 'center' }}>
                <Spin size="large" />
                <div style={{ marginTop: 12, color: '#666' }}>Loading map...</div>
              </div>
            </div>
          )}
          
          <div
            ref={mapRef}
            style={{
              width: '100%',
              height: '500px',
              borderRadius: 8,
              border: '1px solid #d9d9d9',
            }}
          />
        </div>

        {/* Tips */}
        <div style={{ 
          marginTop: 12, 
          fontSize: 12, 
          color: '#8c8c8c',
          display: 'flex',
          gap: 16,
          flexWrap: 'wrap'
        }}>
          <span>💡 Tip: Zoom in for more precise location</span>
          <span>🖱️ Drag marker to fine-tune position</span>
          <span>🔍 Use search for quick navigation</span>
        </div>
      </div>
    </Modal>
  );
};

export default AddressMapPicker;
