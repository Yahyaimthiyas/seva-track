import * as ImageManipulator from 'expo-image-manipulator';

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  timestamp?: Date;
}

interface GeoTagOptions {
  quality?: number;
  format?: 'jpeg' | 'png';
  overlayHeight?: number;
}

export class GeoTagService {
  /**
   * Add geo-tag overlay to an image
   */
  static async addGeoTagToImage(
    imageUri: string,
    location: LocationData,
    options: GeoTagOptions = {}
  ): Promise<string> {
    try {
      const {
        quality = 0.9,
        format = 'jpeg',
        overlayHeight = 120
      } = options;

      // Get image dimensions
      const imageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG }
      );

      // Create geo-tag overlay text
      const overlayText = this.createGeoTagText(location);
      
      // For now, return the original image with geo-tag data stored separately
      // In a production app, you would use a more sophisticated image overlay library
      // or implement server-side image processing
      
      console.log('Geo-tag data prepared for image:', overlayText);
      
      // Return original image for now - geo-tag will be shown in UI overlay
      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        {
          compress: quality,
          format: format === 'jpeg' ? ImageManipulator.SaveFormat.JPEG : ImageManipulator.SaveFormat.PNG,
        }
      );

      return result.uri;
    } catch (error) {
      console.error('Error adding geo-tag to image:', error);
      throw new Error('Failed to add geo-tag overlay to image');
    }
  }

  /**
   * Create geo-tag text overlay
   */
  private static createGeoTagText(location: LocationData): string {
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
      
      const parts = fullAddress.split(',').map(part => part.trim());
      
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
        let shortAddress = foundDistrict;
        const stateIndex = parts.findIndex(part => 
          part.toLowerCase().includes('jharkhand')
        );
        if (stateIndex !== -1) {
          shortAddress += `, ${parts[stateIndex]}`;
        }
        return shortAddress;
      } else {
        const meaningfulParts = parts.filter(part => 
          part.length > 2 && 
          !part.match(/^\d+$/) && 
          !part.toLowerCase().includes('india')
        );
        return meaningfulParts.slice(-2).join(', ') || 'Jharkhand, India';
      }
    };

    const address = getShortAddress(location.address || '');
    const lat = formatCoordinate(location.latitude, true);
    const lng = formatCoordinate(location.longitude, false);
    const timestamp = location.timestamp ? formatTimestamp(location.timestamp) : '';

    return `📍 GPS Map Camera
${address}
Lat ${lat}
Long ${lng}
${timestamp}`;
  }

  /**
   * Get geo-tag text for display purposes
   */
  static getGeoTagText(location: LocationData): string {
    return this.createGeoTagText(location);
  }

  /**
   * Add geo-tag metadata to video (for display purposes)
   */
  static createVideoGeoTagData(location: LocationData): any {
    return {
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address,
        timestamp: location.timestamp || new Date(),
      },
      geoTagText: this.createGeoTagText(location)
    };
  }

  /**
   * Format location for display
   */
  static formatLocationForDisplay(location: LocationData): string {
    const lat = location.latitude.toFixed(6);
    const lng = location.longitude.toFixed(6);
    const address = location.address ? 
      location.address.split(',').slice(0, 2).join(', ') : 
      'Location not available';
    
    return `${address}\n${lat}, ${lng}`;
  }
}
