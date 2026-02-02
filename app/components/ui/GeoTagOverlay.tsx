import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  timestamp?: Date;
}

interface GeoTagOverlayProps {
  location: LocationData;
  style?: any;
}

export const GeoTagOverlay: React.FC<GeoTagOverlayProps> = ({ location, style }) => {
  const formatCoordinate = (coord: number, isLatitude: boolean): string => {
    const direction = isLatitude ? (coord >= 0 ? 'N' : 'S') : (coord >= 0 ? 'E' : 'W');
    const absCoord = Math.abs(coord);
    const degrees = Math.floor(absCoord);
    const minutes = Math.floor((absCoord - degrees) * 60);
    const seconds = ((absCoord - degrees - minutes / 60) * 3600).toFixed(2);
    return `${degrees}°${minutes}'${seconds}"${direction}`;
  };

  const formatTimestamp = (date: Date): string => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear().toString().slice(-2);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} GMT +05:30`;
  };

  const getShortAddress = (fullAddress: string): string => {
    if (!fullAddress) return 'Location not available';
    
    // Extract key parts of the address
    const parts = fullAddress.split(',').map(part => part.trim());
    
    // Try to find district/city and state
    let shortAddress = '';
    
    // Look for Jharkhand districts or major cities
    const jharkhandDistricts = [
      'Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 
      'Hazaribagh', 'Giridih', 'Ramgarh', 'Chatra', 'Gumla'
    ];
    
    const foundDistrict = parts.find(part => 
      jharkhandDistricts.some(district => 
        part.toLowerCase().includes(district.toLowerCase())
      )
    );
    
    if (foundDistrict) {
      shortAddress = foundDistrict;
      // Add state if available
      const stateIndex = parts.findIndex(part => 
        part.toLowerCase().includes('jharkhand')
      );
      if (stateIndex !== -1) {
        shortAddress += `, ${parts[stateIndex]}`;
      }
    } else {
      // Fallback: use last 2-3 meaningful parts
      const meaningfulParts = parts.filter(part => 
        part.length > 2 && 
        !part.match(/^\d+$/) && 
        !part.toLowerCase().includes('india')
      );
      shortAddress = meaningfulParts.slice(-2).join(', ');
    }
    
    return shortAddress || 'Jharkhand, India';
  };

  return (
    <View style={[styles.overlay, style]}>
      {/* GPS Icon and Coordinates */}
      <View style={styles.gpsSection}>
        <View style={styles.gpsHeader}>
          <MaterialCommunityIcons name="crosshairs-gps" size={16} color="#fff" />
          <Text style={styles.gpsText}>GPS Map Camera</Text>
        </View>
        
        <View style={styles.locationInfo}>
          <Text style={styles.addressText}>
            {getShortAddress(location.address || '')}
          </Text>
          
          <Text style={styles.coordinateText}>
            Lat {formatCoordinate(location.latitude, true)}
          </Text>
          <Text style={styles.coordinateText}>
            Long {formatCoordinate(location.longitude, false)}
          </Text>
          
          {location.timestamp && (
            <Text style={styles.timestampText}>
              {formatTimestamp(location.timestamp)}
            </Text>
          )}
        </View>
      </View>
      
      {/* Mini Map Placeholder */}
      <View style={styles.miniMap}>
        <View style={styles.mapPin}>
          <MaterialCommunityIcons name="map-marker" size={20} color="#ff4444" />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderRadius: 8,
    padding: 12,
    alignItems: 'flex-end',
  },
  gpsSection: {
    flex: 1,
    marginRight: 12,
  },
  gpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  gpsText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  locationInfo: {
    gap: 2,
  },
  addressText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  coordinateText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  timestampText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'monospace',
    marginTop: 4,
    opacity: 0.9,
  },
  miniMap: {
    width: 60,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  mapPin: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default GeoTagOverlay;
