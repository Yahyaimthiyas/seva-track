import { db } from '../config/firebase';
import { collection, query, where, getDocs, orderBy, limit, Timestamp } from 'firebase/firestore';
import * as Location from 'expo-location';

export interface LocationData {
  latitude: number;
  longitude: number;
}

export interface ReportData {
  id?: string;
  location: LocationData;
  category: string;
  description: string;
  createdAt: Date | Timestamp;
  status: string;
  userId?: string;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  existingReports: ReportData[];
  mergeRecommendation?: string;
  distance?: number;
}

/**
 * Advanced Geo-Fencing and Duplicate Detection Service
 * Prevents spam and duplicate reports within specified radius
 */
export class GeoFencingService {
  // Default radius for duplicate detection (in meters)
  private static readonly DEFAULT_RADIUS = 100; // 100 meters
  private static readonly DUPLICATE_TIME_WINDOW = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
  private static readonly SIMILARITY_THRESHOLD = 0.7; // 70% similarity for text matching

  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  private static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371000; // Earth's radius in meters
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Calculate text similarity using Levenshtein distance
   */
  private static calculateTextSimilarity(text1: string, text2: string): number {
    const str1 = text1.toLowerCase().trim();
    const str2 = text2.toLowerCase().trim();
    
    if (str1 === str2) return 1;
    if (str1.length === 0 || str2.length === 0) return 0;

    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    const maxLength = Math.max(str1.length, str2.length);
    return 1 - matrix[str2.length][str1.length] / maxLength;
  }

  /**
   * Check for duplicate reports within specified radius and time window
   */
  static async checkForDuplicates(
    newReport: ReportData,
    radiusMeters: number = this.DEFAULT_RADIUS
  ): Promise<DuplicateCheckResult> {
    try {
      // Calculate bounding box for efficient querying
      const { minLat, maxLat, minLon, maxLon } = this.getBoundingBox(
        newReport.location.latitude,
        newReport.location.longitude,
        radiusMeters
      );

      // Query reports within time window and rough geographic bounds
      const cutoffTime = new Date(Date.now() - this.DUPLICATE_TIME_WINDOW);
      const reportsQuery = query(
        collection(db, 'reports'),
        where('createdAt', '>=', Timestamp.fromDate(cutoffTime)),
        where('status', 'in', ['Submitted', 'In Progress']),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(reportsQuery);
      const nearbyReports: ReportData[] = [];

      // Filter by exact distance and category
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.location && data.location.latitude && data.location.longitude) {
          const distance = this.calculateDistance(
            newReport.location.latitude,
            newReport.location.longitude,
            data.location.latitude,
            data.location.longitude
          );

          if (distance <= radiusMeters && data.category === newReport.category) {
            nearbyReports.push({
              id: doc.id,
              location: data.location,
              category: data.category,
              description: data.description || '',
              createdAt: data.createdAt,
              status: data.status,
              userId: data.userId
            });
          }
        }
      });

      // Check for duplicates based on location, category, and description similarity
      const duplicates = nearbyReports.filter(report => {
        const textSimilarity = this.calculateTextSimilarity(
          newReport.description,
          report.description
        );
        return textSimilarity >= this.SIMILARITY_THRESHOLD;
      });

      if (duplicates.length > 0) {
        const closestDuplicate = duplicates.reduce((closest, current) => {
          const currentDistance = this.calculateDistance(
            newReport.location.latitude,
            newReport.location.longitude,
            current.location.latitude,
            current.location.longitude
          );
          const closestDistance = this.calculateDistance(
            newReport.location.latitude,
            newReport.location.longitude,
            closest.location.latitude,
            closest.location.longitude
          );
          return currentDistance < closestDistance ? current : closest;
        });

        return {
          isDuplicate: true,
          existingReports: duplicates,
          mergeRecommendation: this.generateMergeRecommendation(duplicates),
          distance: this.calculateDistance(
            newReport.location.latitude,
            newReport.location.longitude,
            closestDuplicate.location.latitude,
            closestDuplicate.location.longitude
          )
        };
      }

      return {
        isDuplicate: false,
        existingReports: nearbyReports
      };

    } catch (error) {
      console.error('Error checking for duplicates:', error);
      // Return false to allow submission if check fails
      return {
        isDuplicate: false,
        existingReports: []
      };
    }
  }

  /**
   * Get bounding box for efficient geographic querying
   */
  private static getBoundingBox(lat: number, lon: number, radiusMeters: number) {
    const latDelta = radiusMeters / 111000; // Rough conversion: 1 degree ≈ 111km
    const lonDelta = radiusMeters / (111000 * Math.cos(this.toRadians(lat)));

    return {
      minLat: lat - latDelta,
      maxLat: lat + latDelta,
      minLon: lon - lonDelta,
      maxLon: lon + lonDelta
    };
  }

  /**
   * Generate merge recommendation message
   */
  private static generateMergeRecommendation(duplicates: ReportData[]): string {
    if (duplicates.length === 1) {
      const report = duplicates[0];
      return `Similar ${report.category} issue already reported nearby. Status: ${report.status}. Consider updating the existing report instead.`;
    }
    
    return `${duplicates.length} similar issues found in this area. Consider consolidating reports to avoid duplication.`;
  }

  /**
   * Create geo-fence around user's location for real-time monitoring
   */
  static async createGeoFence(
    location: LocationData,
    radiusMeters: number = 500,
    onEnter?: (reports: ReportData[]) => void,
    onExit?: () => void
  ): Promise<string> {
    try {
      // This would integrate with a background location service
      // For now, we'll return a fence ID for tracking
      const fenceId = `fence_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // In a production app, you'd register this with a background location service
      console.log(`Geo-fence created: ${fenceId} at ${location.latitude}, ${location.longitude} with radius ${radiusMeters}m`);
      
      return fenceId;
    } catch (error) {
      console.error('Error creating geo-fence:', error);
      throw error;
    }
  }

  /**
   * Validate if location is within service area
   */
  static async validateServiceArea(location: LocationData): Promise<boolean> {
    // Define service areas (you can expand this based on your coverage)
    const serviceAreas = [
      { name: 'Ranchi', lat: 23.3441, lon: 85.3096, radius: 50000 }, // 50km radius
      { name: 'Jamshedpur', lat: 22.8046, lon: 86.2029, radius: 40000 },
      { name: 'Bokaro', lat: 23.6693, lon: 86.1511, radius: 30000 },
      { name: 'Dhanbad', lat: 23.7957, lon: 86.4304, radius: 35000 }
    ];

    return serviceAreas.some(area => {
      const distance = this.calculateDistance(
        location.latitude,
        location.longitude,
        area.lat,
        area.lon
      );
      return distance <= area.radius;
    });
  }

  /**
   * Get nearby reports for context
   */
  static async getNearbyReports(
    location: LocationData,
    radiusMeters: number = 1000,
    maxResults: number = 10
  ): Promise<ReportData[]> {
    try {
      const reportsQuery = query(
        collection(db, 'reports'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(reportsQuery);
      const nearbyReports: ReportData[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.location && data.location.latitude && data.location.longitude) {
          const distance = this.calculateDistance(
            location.latitude,
            location.longitude,
            data.location.latitude,
            data.location.longitude
          );

          if (distance <= radiusMeters && nearbyReports.length < maxResults) {
            nearbyReports.push({
              id: doc.id,
              location: data.location,
              category: data.category,
              description: data.description || '',
              createdAt: data.createdAt,
              status: data.status,
              userId: data.userId
            });
          }
        }
      });

      return nearbyReports.sort((a, b) => {
        const distanceA = this.calculateDistance(
          location.latitude,
          location.longitude,
          a.location.latitude,
          a.location.longitude
        );
        const distanceB = this.calculateDistance(
          location.latitude,
          location.longitude,
          b.location.latitude,
          b.location.longitude
        );
        return distanceA - distanceB;
      });

    } catch (error) {
      console.error('Error getting nearby reports:', error);
      return [];
    }
  }
}
