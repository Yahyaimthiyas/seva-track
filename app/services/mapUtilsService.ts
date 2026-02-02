import { Report } from './firestoreReportService';

export interface ClusterMarker {
  id: string;
  coordinate: {
    latitude: number;
    longitude: number;
  };
  reports: Report[];
  count: number;
  type: 'cluster' | 'single';
  severity: string;
  category: string;
}

export interface DuplicateGroup {
  id: string;
  reports: Report[];
  coordinate: {
    latitude: number;
    longitude: number;
  };
  primaryReport: Report;
  duplicateCount: number;
}

/**
 * Map utilities service for clustering, duplicate detection, and distance calculations
 */
export class MapUtilsService {
  private static readonly CLUSTER_RADIUS = 0.001; // ~100 meters in degrees
  private static readonly DUPLICATE_RADIUS = 0.0005; // ~50 meters in degrees
  private static readonly EARTH_RADIUS_KM = 6371;

  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return this.EARTH_RADIUS_KM * c;
  }

  /**
   * Convert degrees to radians
   */
  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Format distance for display
   */
  static formatDistance(distanceKm: number): string {
    if (distanceKm < 1) {
      return `${Math.round(distanceKm * 1000)}m`;
    } else if (distanceKm < 10) {
      return `${distanceKm.toFixed(1)}km`;
    } else {
      return `${Math.round(distanceKm)}km`;
    }
  }

  /**
   * Detect and group duplicate reports
   */
  static detectDuplicates(reports: Report[]): DuplicateGroup[] {
    const duplicateGroups: DuplicateGroup[] = [];
    const processedReports = new Set<string>();

    reports.forEach(report => {
      if (processedReports.has(report.id!)) return;

      const duplicates = reports.filter(otherReport => {
        if (otherReport.id === report.id || processedReports.has(otherReport.id!)) {
          return false;
        }

        // Check if same category and within duplicate radius
        if (otherReport.category === report.category) {
          const distance = this.calculateDistance(
            report.location.latitude,
            report.location.longitude,
            otherReport.location.latitude,
            otherReport.location.longitude
          );
          
          return distance <= (this.DUPLICATE_RADIUS * 111); // Convert degrees to km
        }
        
        return false;
      });

      if (duplicates.length > 0) {
        const allReports = [report, ...duplicates];
        
        // Mark all as processed
        allReports.forEach(r => processedReports.add(r.id!));

        // Find primary report (most recent or highest severity)
        const primaryReport = allReports.reduce((primary, current) => {
          const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
          const primarySeverity = severityOrder[primary.severity as keyof typeof severityOrder] || 0;
          const currentSeverity = severityOrder[current.severity as keyof typeof severityOrder] || 0;
          
          if (currentSeverity > primarySeverity) return current;
          if (currentSeverity === primarySeverity && current.createdAt > primary.createdAt) return current;
          return primary;
        });

        // Calculate center coordinate
        const avgLat = allReports.reduce((sum, r) => sum + r.location.latitude, 0) / allReports.length;
        const avgLon = allReports.reduce((sum, r) => sum + r.location.longitude, 0) / allReports.length;

        duplicateGroups.push({
          id: `duplicate_${primaryReport.id}`,
          reports: allReports,
          coordinate: {
            latitude: avgLat,
            longitude: avgLon
          },
          primaryReport,
          duplicateCount: allReports.length
        });
      } else {
        processedReports.add(report.id!);
      }
    });

    return duplicateGroups;
  }

  /**
   * Cluster nearby markers for better map performance
   */
  static clusterMarkers(reports: Report[], zoomLevel: number = 10): ClusterMarker[] {
    // Adjust cluster radius based on zoom level
    const dynamicRadius = this.CLUSTER_RADIUS * Math.pow(2, Math.max(0, 15 - zoomLevel));
    
    const clusters: ClusterMarker[] = [];
    const processedReports = new Set<string>();

    reports.forEach(report => {
      if (processedReports.has(report.id!)) return;

      const nearbyReports = reports.filter(otherReport => {
        if (otherReport.id === report.id || processedReports.has(otherReport.id!)) {
          return false;
        }

        const distance = Math.sqrt(
          Math.pow(report.location.latitude - otherReport.location.latitude, 2) +
          Math.pow(report.location.longitude - otherReport.location.longitude, 2)
        );

        return distance <= dynamicRadius;
      });

      const clusterReports = [report, ...nearbyReports];
      
      // Mark all as processed
      clusterReports.forEach(r => processedReports.add(r.id!));

      // Calculate cluster center
      const avgLat = clusterReports.reduce((sum, r) => sum + r.location.latitude, 0) / clusterReports.length;
      const avgLon = clusterReports.reduce((sum, r) => sum + r.location.longitude, 0) / clusterReports.length;

      // Determine cluster severity (highest severity in cluster)
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      const highestSeverity = clusterReports.reduce((highest, current) => {
        const currentLevel = severityOrder[current.severity as keyof typeof severityOrder] || 0;
        const highestLevel = severityOrder[highest as keyof typeof severityOrder] || 0;
        return currentLevel > highestLevel ? current.severity : highest;
      }, 'low');

      // Determine most common category
      const categoryCount: Record<string, number> = {};
      clusterReports.forEach(r => {
        categoryCount[r.category] = (categoryCount[r.category] || 0) + 1;
      });
      const mostCommonCategory = Object.keys(categoryCount).reduce((a, b) => 
        categoryCount[a] > categoryCount[b] ? a : b
      );

      clusters.push({
        id: clusterReports.length === 1 ? report.id! : `cluster_${report.id}`,
        coordinate: {
          latitude: avgLat,
          longitude: avgLon
        },
        reports: clusterReports,
        count: clusterReports.length,
        type: clusterReports.length === 1 ? 'single' : 'cluster',
        severity: highestSeverity,
        category: mostCommonCategory
      });
    });

    return clusters;
  }

  /**
   * Generate heatmap data points
   */
  static generateHeatmapData(reports: Report[]): {
    latitude: number;
    longitude: number;
    weight: number;
  }[] {
    const severityWeights = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1
    };

    return reports.map(report => ({
      latitude: report.location.latitude,
      longitude: report.location.longitude,
      weight: severityWeights[report.severity as keyof typeof severityWeights] || 1
    }));
  }

  /**
   * Filter reports by search query
   */
  static searchReports(reports: Report[], query: string): Report[] {
    if (!query.trim()) return reports;

    const searchTerm = query.toLowerCase().trim();
    
    return reports.filter(report => {
      return (
        report.title.toLowerCase().includes(searchTerm) ||
        report.description.toLowerCase().includes(searchTerm) ||
        report.category.toLowerCase().includes(searchTerm) ||
        report.location.address?.toLowerCase().includes(searchTerm) ||
        report.location.city?.toLowerCase().includes(searchTerm) ||
        report.location.state?.toLowerCase().includes(searchTerm)
      );
    });
  }

  /**
   * Sort reports by various criteria
   */
  static sortReports(reports: Report[], sortBy: 'newest' | 'oldest' | 'severity' | 'distance', userLocation?: { latitude: number; longitude: number }): Report[] {
    const sortedReports = [...reports];

    switch (sortBy) {
      case 'newest':
        return sortedReports.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      case 'oldest':
        return sortedReports.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      
      case 'severity':
        const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return sortedReports.sort((a, b) => {
          const aSeverity = severityOrder[a.severity as keyof typeof severityOrder] || 0;
          const bSeverity = severityOrder[b.severity as keyof typeof severityOrder] || 0;
          return bSeverity - aSeverity;
        });
      
      case 'distance':
        if (!userLocation) return sortedReports;
        return sortedReports.sort((a, b) => {
          const distanceA = this.calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            a.location.latitude,
            a.location.longitude
          );
          const distanceB = this.calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            b.location.latitude,
            b.location.longitude
          );
          return distanceA - distanceB;
        });
      
      default:
        return sortedReports;
    }
  }

  /**
   * Get optimal map region to fit all reports
   */
  static getOptimalRegion(reports: Report[], padding: number = 0.01): {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  } {
    if (reports.length === 0) {
      return {
        latitude: 28.6139, // Default to Delhi
        longitude: 77.2090,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      };
    }

    const latitudes = reports.map(r => r.location.latitude);
    const longitudes = reports.map(r => r.location.longitude);

    const minLat = Math.min(...latitudes);
    const maxLat = Math.max(...latitudes);
    const minLon = Math.min(...longitudes);
    const maxLon = Math.max(...longitudes);

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    
    const latDelta = Math.max(maxLat - minLat + padding, 0.01);
    const lonDelta = Math.max(maxLon - minLon + padding, 0.01);

    return {
      latitude: centerLat,
      longitude: centerLon,
      latitudeDelta: latDelta,
      longitudeDelta: lonDelta,
    };
  }
}
