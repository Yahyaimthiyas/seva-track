import { collection, getDocs, query, orderBy, limit, where, startAfter, DocumentSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import CacheService from './cacheService';

interface OptimizedReport {
  id: string;
  title: string;
  status: string;
  location: string;
  submittedAt: string;
  submittedBy: string;
  description: string;
  imageUrl: string | null;
  category: string;
  severity: string;
  department: string;
  district: string;
  color: string;
}

interface AnalyticsData {
  totalReports: number;
  statusBreakdown: { [key: string]: number };
  categoryBreakdown: { [key: string]: number };
  severityBreakdown: { [key: string]: number };
  areaBreakdown: { [key: string]: number };
}

class OptimizedFirebaseService {
  private static instance: OptimizedFirebaseService;
  private cache = CacheService;

  static getInstance(): OptimizedFirebaseService {
    if (!OptimizedFirebaseService.instance) {
      OptimizedFirebaseService.instance = new OptimizedFirebaseService();
    }
    return OptimizedFirebaseService.instance;
  }

  // Get reports with caching and pagination
  async getReports(limitCount: number = 20, useCache: boolean = true): Promise<OptimizedReport[]> {
    const cacheKey = this.cache.generateKey('reports', limitCount.toString());
    
    if (useCache) {
      const cached = await this.cache.get<OptimizedReport[]>(cacheKey);
      if (cached) {
        console.log('📦 Reports loaded from cache');
        return cached;
      }
    }

    try {
      console.log('🔥 Loading reports from Firebase');
      const reportsQuery = query(
        collection(db, "reports"),
        orderBy("createdAt", "desc"),
        limit(limitCount)
      );
      
      const querySnapshot = await getDocs(reportsQuery);
      const reports: OptimizedReport[] = querySnapshot.docs.map(doc => {
        const data = doc.data();
        
        // Optimize image handling - only get main image
        const mainImage = data.images && data.images.length > 0 
          ? (data.images.find((img: any) => img.isMain) || data.images[0])
          : null;
        
        return {
          id: doc.id,
          title: data.title || data.category || 'Unknown Issue',
          status: data.status || 'Submitted',
          location: data.location?.address || (data.location ? `${data.location.latitude?.toFixed(4)}, ${data.location.longitude?.toFixed(4)}` : 'Unknown location'),
          submittedAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          submittedBy: data.userEmail || data.userId || 'Anonymous',
          description: data.description || '',
          imageUrl: mainImage?.base64 || null,
          category: data.category || 'other',
          severity: data.severity || 'medium',
          department: data.department || '',
          district: data.district || '',
          color: data.severity === "high" ? "#D9534F" : data.severity === "medium" ? "#FF9933" : "#28A745"
        };
      });

      // Cache for 3 minutes
      await this.cache.set(cacheKey, reports, 3);
      return reports;
    } catch (error) {
      console.error('Error loading reports:', error);
      throw error;
    }
  }

  // Get analytics data with caching
  async getAnalyticsData(useCache: boolean = true): Promise<AnalyticsData> {
    const cacheKey = this.cache.generateKey('analytics');
    
    if (useCache) {
      const cached = await this.cache.get<AnalyticsData>(cacheKey);
      if (cached) {
        console.log('📊 Analytics loaded from cache');
        return cached;
      }
    }

    try {
      console.log('🔥 Loading analytics from Firebase');
      const reportsQuery = query(collection(db, "reports"));
      const querySnapshot = await getDocs(reportsQuery);
      
      const analyticsData: AnalyticsData = {
        totalReports: 0,
        statusBreakdown: {},
        categoryBreakdown: {},
        severityBreakdown: {},
        areaBreakdown: {}
      };

      querySnapshot.docs.forEach(doc => {
        const data = doc.data();
        analyticsData.totalReports++;

        // Status breakdown
        const status = data.status || 'Submitted';
        analyticsData.statusBreakdown[status] = (analyticsData.statusBreakdown[status] || 0) + 1;

        // Category breakdown
        const category = data.category || 'Other';
        analyticsData.categoryBreakdown[category] = (analyticsData.categoryBreakdown[category] || 0) + 1;

        // Severity breakdown
        const severity = data.severity || 'medium';
        analyticsData.severityBreakdown[severity] = (analyticsData.severityBreakdown[severity] || 0) + 1;

        // Area breakdown (district only)
        const district = data.district || 'Unknown';
        if (district && district !== 'Unknown') {
          analyticsData.areaBreakdown[district] = (analyticsData.areaBreakdown[district] || 0) + 1;
        }
      });

      // Cache for 5 minutes
      await this.cache.set(cacheKey, analyticsData, 5);
      return analyticsData;
    } catch (error) {
      console.error('Error loading analytics:', error);
      throw error;
    }
  }

  // Get reports by user with caching
  async getUserReports(userId: string, useCache: boolean = true): Promise<OptimizedReport[]> {
    const cacheKey = this.cache.generateKey('user_reports', userId);
    
    if (useCache) {
      const cached = await this.cache.get<OptimizedReport[]>(cacheKey);
      if (cached) {
        console.log('👤 User reports loaded from cache');
        return cached;
      }
    }

    try {
      console.log('🔥 Loading user reports from Firebase');
      const reportsQuery = query(
        collection(db, "reports"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc")
      );
      
      const querySnapshot = await getDocs(reportsQuery);
      const reports: OptimizedReport[] = querySnapshot.docs.map(doc => {
        const data = doc.data();
        const mainImage = data.images && data.images.length > 0 
          ? (data.images.find((img: any) => img.isMain) || data.images[0])
          : null;
        
        return {
          id: doc.id,
          title: data.title || data.category || 'Unknown Issue',
          status: data.status || 'Submitted',
          location: data.location?.address || 'Unknown location',
          submittedAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          submittedBy: data.userEmail || data.userId || 'Anonymous',
          description: data.description || '',
          imageUrl: mainImage?.base64 || null,
          category: data.category || 'other',
          severity: data.severity || 'medium',
          department: data.department || '',
          district: data.district || '',
          color: data.severity === "high" ? "#D9534F" : data.severity === "medium" ? "#FF9933" : "#28A745"
        };
      });

      // Cache for 2 minutes (user data changes more frequently)
      await this.cache.set(cacheKey, reports, 2);
      return reports;
    } catch (error) {
      console.error('Error loading user reports:', error);
      throw error;
    }
  }

  // Clear all caches (useful for force refresh)
  async clearCache(): Promise<void> {
    await this.cache.clear();
  }

  // Invalidate specific cache
  async invalidateCache(type: 'reports' | 'analytics' | 'user_reports', userId?: string): Promise<void> {
    if (type === 'user_reports' && userId) {
      const cacheKey = this.cache.generateKey('user_reports', userId);
      await this.cache.remove(cacheKey);
    } else {
      const cacheKey = this.cache.generateKey(type);
      await this.cache.remove(cacheKey);
    }
  }
}

export default OptimizedFirebaseService.getInstance();
