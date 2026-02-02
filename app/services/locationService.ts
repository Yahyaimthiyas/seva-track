import * as Location from 'expo-location';
import NetInfo from '@react-native-community/netinfo';

export interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  accuracy?: number;
}

export interface LocationPermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
  status: Location.PermissionStatus;
}

/**
 * Enhanced location service with better error handling and fallbacks
 */
export class LocationService {
  
  /**
   * Request location permissions with detailed status
   */
  static async requestLocationPermission(): Promise<LocationPermissionStatus> {
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      
      return {
        granted: status === 'granted',
        canAskAgain,
        status
      };
    } catch (error) {
      console.error('Error requesting location permission:', error);
      return {
        granted: false,
        canAskAgain: false,
        status: 'denied' as Location.PermissionStatus
      };
    }
  }

  /**
   * Get current location with improved error handling
   */
  static async getCurrentLocation(options?: {
    accuracy?: Location.Accuracy;
    timeout?: number;
  }): Promise<LocationData | null> {
    try {
      // Check permissions first
      const permission = await this.requestLocationPermission();
      if (!permission.granted) {
        throw new Error('Location permission not granted');
      }

      // Check network connectivity
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        console.warn('No internet connection for location services');
      }

      // Get location with proper options
      const locationOptions: Location.LocationOptions = {
        accuracy: options?.accuracy || Location.Accuracy.Balanced,
        timeInterval: options?.timeout || 15000,
        distanceInterval: 0,
      };

      const location = await Location.getCurrentPositionAsync(locationOptions);
      
      if (!location || !location.coords) {
        throw new Error('Unable to get location coordinates');
      }

      const locationData: LocationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy || undefined
      };

      // Try to get address with fallback
      try {
        if (netState.isConnected) {
          const addressData = await this.reverseGeocode(
            location.coords.latitude,
            location.coords.longitude
          );
          
          if (addressData) {
            locationData.address = addressData.address;
            locationData.city = addressData.city;
            locationData.state = addressData.state;
            locationData.country = addressData.country;
          }
        }
      } catch (geocodeError) {
        console.warn('Reverse geocoding failed, using coordinates only:', geocodeError);
        // Continue without address data
      }

      return locationData;

    } catch (error) {
      console.error('Error getting current location:', error);
      return null;
    }
  }

  /**
   * Reverse geocode with retry logic and fallbacks
   */
  static async reverseGeocode(
    latitude: number, 
    longitude: number,
    retries: number = 2
  ): Promise<{
    address?: string;
    city?: string;
    state?: string;
    country?: string;
  } | null> {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        // Check network first
        const netState = await NetInfo.fetch();
        if (!netState.isConnected) {
          throw new Error('No internet connection for geocoding');
        }

        const results = await Location.reverseGeocodeAsync({ latitude, longitude });

        if (results && results.length > 0) {
          const result = results[0];
          
          return {
            address: this.formatAddress(result),
            city: result.city || result.district || undefined,
            state: result.region || undefined,
            country: result.country || undefined
          };
        }

        // If no results, throw error to trigger retry
        throw new Error('No geocoding results found');

      } catch (error) {
        console.warn(`Reverse geocoding attempt ${attempt + 1} failed:`, error);
        
        if (attempt === retries) {
          // Last attempt failed, return null
          console.error('All reverse geocoding attempts failed:', error);
          return null;
        }

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }

    return null;
  }

  /**
   * Format address from geocoding result
   */
  private static formatAddress(result: Location.LocationGeocodedAddress): string {
    const parts = [
      result.streetNumber,
      result.street,
      result.district,
      result.city || result.district,
      result.region,
      result.postalCode
    ].filter(Boolean);

    return parts.join(', ');
  }

  /**
   * Get location name with fallback to coordinates
   */
  static async getLocationName(latitude: number, longitude: number): Promise<string> {
    try {
      const addressData = await this.reverseGeocode(latitude, longitude);
      
      if (addressData?.address) {
        return addressData.address;
      }
      
      if (addressData?.city && addressData?.state) {
        return `${addressData.city}, ${addressData.state}`;
      }
      
      if (addressData?.city) {
        return addressData.city;
      }

    } catch (error) {
      console.warn('Failed to get location name:', error);
    }

    // Fallback to coordinates
    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  }

  /**
   * Check if location services are enabled
   */
  static async isLocationEnabled(): Promise<boolean> {
    try {
      return await Location.hasServicesEnabledAsync();
    } catch (error) {
      console.error('Error checking location services:', error);
      return false;
    }
  }

  /**
   * Get distance between two points (in kilometers)
   */
  static getDistance(
    lat1: number, lon1: number,
    lat2: number, lon2: number
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Validate coordinates
   */
  static isValidCoordinates(latitude: number, longitude: number): boolean {
    return (
      typeof latitude === 'number' &&
      typeof longitude === 'number' &&
      latitude >= -90 && latitude <= 90 &&
      longitude >= -180 && longitude <= 180 &&
      !isNaN(latitude) && !isNaN(longitude)
    );
  }
}
