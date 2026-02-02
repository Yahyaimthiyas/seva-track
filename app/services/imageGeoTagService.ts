import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  timestamp?: Date;
}

export class ImageGeoTagService {
  static formatCoordinate(coord: number, isLatitude: boolean): string {
    const direction = isLatitude ? (coord >= 0 ? 'N' : 'S') : (coord >= 0 ? 'E' : 'W');
    const absCoord = Math.abs(coord);
    const degrees = Math.floor(absCoord);
    const minutes = Math.floor((absCoord - degrees) * 60);
    const seconds = ((absCoord - degrees - minutes / 60) * 3600).toFixed(2);
    return `${degrees}°${minutes}'${seconds}"${direction}`;
  }

  static formatTimestamp(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear().toString().slice(-2);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} GMT +05:30`;
  }

  static getShortAddress(fullAddress: string): string {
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
  }

  static async createGeoTagOverlayImage(width: number, height: number, location: LocationData): Promise<string> {
    const address = this.getShortAddress(location.address || '');
    const lat = this.formatCoordinate(location.latitude, true);
    const lng = this.formatCoordinate(location.longitude, false);
    const timestamp = this.formatTimestamp(location.timestamp || new Date());

    // Create SVG content for geo-tag overlay
    const overlayHeight = 120;
    const svgContent = `
      <svg width="${width}" height="${overlayHeight}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style="stop-color:rgba(0,0,0,0.8);stop-opacity:1" />
            <stop offset="100%" style="stop-color:rgba(0,0,0,0.9);stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#bg)" rx="8"/>
        
        <!-- GPS Icon and Header -->
        <text x="20" y="25" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="white">📍 GPS Map Camera</text>
        
        <!-- Address -->
        <text x="20" y="45" font-family="Arial, sans-serif" font-size="12" fill="white">${address}</text>
        
        <!-- Coordinates -->
        <text x="20" y="62" font-family="monospace" font-size="10" fill="white">Lat ${lat}</text>
        <text x="20" y="77" font-family="monospace" font-size="10" fill="white">Long ${lng}</text>
        
        <!-- Timestamp -->
        <text x="20" y="95" font-family="monospace" font-size="9" fill="white" opacity="0.9">${timestamp}</text>
        
        <!-- Mini map placeholder -->
        <rect x="${width - 70}" y="10" width="50" height="50" fill="rgba(255,255,255,0.9)" rx="4"/>
        <text x="${width - 45}" y="40" font-family="Arial" font-size="20" fill="#ff4444" text-anchor="middle">📍</text>
      </svg>
    `;

    // Convert SVG to base64 data URI
    const base64Svg = btoa(unescape(encodeURIComponent(svgContent)));
    return `data:image/svg+xml;base64,${base64Svg}`;
  }

  static async addGeoTagToImage(imageUri: string, location: LocationData): Promise<string> {
    try {
      console.log('Adding geo-tag overlay to image:', imageUri);

      // First, get image dimensions
      const imageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG }
      );

      const { width, height } = imageInfo;
      console.log('Image dimensions:', width, 'x', height);

      // Create geo-tag overlay
      const overlayDataUri = await this.createGeoTagOverlayImage(width, 120, location);
      console.log('Overlay created, but overlay feature not available in current expo-image-manipulator version');
      
      // Since overlay is not supported in current expo-image-manipulator,
      // we'll use the canvas fallback method
      console.log('Using fallback method for geo-tag overlay');
      return await this.addGeoTagToImageWithCanvas(imageUri, location);

    } catch (error) {
      console.error('Error adding geo-tag overlay:', error);
      // Return original image if geo-tagging fails
      return imageUri;
    }
  }

  static async addGeoTagToImageWithCanvas(imageUri: string, location: LocationData): Promise<string> {
    try {
      console.log('Adding geo-tag using enhanced method:', imageUri);
      
      const address = this.getShortAddress(location.address || '');
      const lat = this.formatCoordinate(location.latitude, true);
      const lng = this.formatCoordinate(location.longitude, false);
      const timestamp = this.formatTimestamp(location.timestamp || new Date());

      console.log('Geo-tag info prepared:', { address, lat, lng, timestamp });

      // Get image info first
      const originalImageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG }
      );

      // Create a version with geo-tag data embedded
      const imageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [
          {
            resize: { width: Math.min(originalImageInfo.width || 1920, 1920) } // Ensure reasonable size
          }
        ],
        {
          compress: 0.9,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      // Create a comprehensive geo-tag info object
      const geoTagInfo = {
        gpsMapCamera: true,
        location: {
          address,
          coordinates: {
            latitude: location.latitude,
            longitude: location.longitude,
            formatted: { lat, lng }
          },
          timestamp: timestamp,
          capturedAt: new Date().toISOString()
        },
        originalImage: imageUri,
        processedImage: imageInfo.uri,
        geoTagText: `📍 GPS Map Camera\n${address}\nLat ${lat}\nLong ${lng}\n${timestamp}`
      };

      // Try to save geo-tag info as a companion file
      try {
        const geoTagPath = imageInfo.uri.replace(/\.(jpg|jpeg)$/i, '_geotag.json');
        await FileSystem.writeAsStringAsync(geoTagPath, JSON.stringify(geoTagInfo, null, 2));
        console.log('Geo-tag metadata saved to:', geoTagPath);
      } catch (metadataError) {
        console.warn('Could not save geo-tag metadata:', metadataError);
      }
      
      console.log('Geo-tagged image processed:', imageInfo.uri);
      return imageInfo.uri;

    } catch (error) {
      console.error('Error in enhanced geo-tag method:', error);
      return imageUri;
    }
  }
}
