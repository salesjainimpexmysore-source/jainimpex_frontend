import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Tabs, Statistic, Tag, message } from 'antd';
import { MapPin, Navigation, Layers } from 'lucide-react';
import { 
  DealerLocationMap, 
  MultiDealerMap, 
  NearbyDealersFinder,
  DealerDistanceCalculator 
} from './DealerMap';
import apiService from '../services/api';

/**
 * DealerMapDemo - Demonstration page for all dealer map components
 * This shows how to use each component with real dealer data
 */
const DealerMapDemo = () => {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDealer, setSelectedDealer] = useState(null);

  // Example warehouse location (Bangalore)
  const warehouseLocation = {
    lat: 12.9716,
    lng: 77.5946,
    name: 'Main Warehouse - Bangalore'
  };

  useEffect(() => {
    fetchDealers();
  }, []);

  const fetchDealers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getDealers({ limit: 2000 });
      if (response.success) {
        setDealers(response.dealers || []);
        
        // Select first dealer with location as example
        const dealerWithLocation = response.dealers.find(
          d => d.location?.coordinates?.lat
        );
        if (dealerWithLocation) {
          setSelectedDealer(dealerWithLocation);
        }
      }
    } catch (error) {
      console.error('Error fetching dealers:', error);
      message.error('Failed to load dealers');
    } finally {
      setLoading(false);
    }
  };

  const dealersWithLocation = dealers.filter(
    d => d.location?.coordinates?.lat && d.location?.coordinates?.lng
  );

  const dealersWithoutLocation = dealers.filter(
    d => !d.location?.coordinates?.lat || !d.location?.coordinates?.lng
  );

  const tabItems = [
    {
      key: '1',
      label: (
        <span>
          <MapPin size={16} style={{ marginRight: 8 }} />
          Single Dealer Map
        </span>
      ),
      children: (
        <div>
          <Card 
            title="Single Dealer Location Map" 
            style={{ marginBottom: 16 }}
            extra={
              selectedDealer && (
                <Tag color="green">
                  {selectedDealer.name}
                </Tag>
              )
            }
          >
            <p style={{ marginBottom: 16, color: '#666' }}>
              This component displays a single dealer on an interactive Google Map with 
              directions and detailed information.
            </p>
            
            {selectedDealer ? (
              <DealerLocationMap 
                dealer={selectedDealer}
                height={500}
                showDirections={true}
              />
            ) : (
              <div style={{ 
                padding: 40, 
                textAlign: 'center', 
                backgroundColor: '#f5f5f5',
                borderRadius: 8 
              }}>
                <MapPin size={48} style={{ color: '#ccc', marginBottom: 16 }} />
                <p>No dealer with location data available</p>
              </div>
            )}
          </Card>

          {/* Dealer Selection */}
          {dealersWithLocation.length > 0 && (
            <Card title="Select a Dealer to View">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {dealersWithLocation.map(dealer => (
                  <Tag
                    key={dealer._id}
                    color={selectedDealer?._id === dealer._id ? 'orange' : 'default'}
                    style={{ 
                      cursor: 'pointer',
                      padding: '4px 12px',
                      fontSize: 14
                    }}
                    onClick={() => setSelectedDealer(dealer)}
                  >
                    {dealer.name}
                  </Tag>
                ))}
              </div>
            </Card>
          )}
        </div>
      ),
    },
    {
      key: '2',
      label: (
        <span>
          <Layers size={16} style={{ marginRight: 8 }} />
          Multiple Dealers Map
        </span>
      ),
      children: (
        <Card title="All Dealers on One Map">
          <p style={{ marginBottom: 16, color: '#666' }}>
            This component displays all dealers on a single map with filters by dealer type.
            Click on markers to see dealer details and get directions.
          </p>
          
          <MultiDealerMap 
            dealers={dealers}
            height={600}
            showFilters={true}
          />
        </Card>
      ),
    },
    {
      key: '3',
      label: (
        <span>
          <Navigation size={16} style={{ marginRight: 8 }} />
          Nearby Dealers Finder
        </span>
      ),
      children: (
        <Card title="Find Dealers Near Warehouse">
          <p style={{ marginBottom: 16, color: '#666' }}>
            This component finds dealers within a specified radius from a center point.
            Useful for delivery planning and route optimization.
          </p>
          
          <NearbyDealersFinder 
            dealers={dealers}
            centerLocation={warehouseLocation}
            defaultRadius={50}
          />
        </Card>
      ),
    },
    {
      key: '4',
      label: 'Distance Calculator',
      children: (
        <Card title="Distance Calculations">
          <p style={{ marginBottom: 16, color: '#666' }}>
            Calculate distances from warehouse to each dealer for delivery planning.
          </p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {dealersWithLocation.map(dealer => (
              <Card 
                key={dealer._id}
                size="small"
                style={{ backgroundColor: '#fafafa' }}
              >
                <Row align="middle" gutter={16}>
                  <Col flex="auto">
                    <div>
                      <strong>{dealer.name}</strong>
                      <div style={{ fontSize: 12, color: '#666' }}>
                        {dealer.code} • {dealer.dealerType}
                      </div>
                    </div>
                  </Col>
                  <Col>
                    <DealerDistanceCalculator 
                      fromLocation={warehouseLocation}
                      dealer={dealer}
                      autoCalculate={true}
                    />
                  </Col>
                </Row>
              </Card>
            ))}
            
            {dealersWithLocation.length === 0 && (
              <div style={{ 
                padding: 40, 
                textAlign: 'center', 
                backgroundColor: '#f5f5f5',
                borderRadius: 8 
              }}>
                <p>No dealers with location data available</p>
              </div>
            )}
          </div>
        </Card>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 600, marginBottom: 8 }}>
          Dealer Location Mapping Demo
        </h1>
        <p style={{ color: '#666', fontSize: 16 }}>
          Interactive demonstration of all dealer map components with real data
        </p>
      </div>

      {/* Statistics */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="Total Dealers"
              value={dealers.length}
              prefix={<MapPin size={20} />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="With Location Data"
              value={dealersWithLocation.length}
              valueStyle={{ color: '#52c41a' }}
              prefix={<MapPin size={20} />}
              suffix={`/ ${dealers.length}`}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Without Location"
              value={dealersWithoutLocation.length}
              valueStyle={{ color: '#faad14' }}
              prefix={<MapPin size={20} />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Coverage"
              value={dealers.length > 0 ? Math.round((dealersWithLocation.length / dealers.length) * 100) : 0}
              suffix="%"
              valueStyle={{ 
                color: dealersWithLocation.length / dealers.length > 0.7 ? '#52c41a' : '#faad14' 
              }}
            />
          </Card>
        </Col>
      </Row>

      {/* Tabs with Components */}
      <Card>
        <Tabs items={tabItems} />
      </Card>

      {/* Info Box */}
      <Card 
        style={{ marginTop: 24, backgroundColor: '#f0f5ff', border: '1px solid #adc6ff' }}
      >
        <h3 style={{ marginBottom: 12 }}>💡 Implementation Notes</h3>
        <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
          <li>All components use real dealer data from your database</li>
          <li>Dealers with location data show a green pin icon in the dealer list</li>
          <li>Click "View on Map" in the dealer actions menu to see location</li>
          <li>Run <code>node geocode-dealers.js</code> to add coordinates to dealers without location</li>
          <li>Components are fully responsive and work on mobile devices</li>
        </ul>
      </Card>
    </div>
  );
};

export default DealerMapDemo;

