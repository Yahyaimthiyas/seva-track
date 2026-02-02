import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import NetInfo from "@react-native-community/netinfo";
import { 
  FirebaseReportService, 
  Report, 
  CreateReportData, 
  UpdateReportData, 
  ReportQueryOptions,
  ReportStats
} from '../services/firebaseReportService';
import { UploadProgress } from '../services/firebaseStorageService';
import { DocumentSnapshot } from 'firebase/firestore';

interface UseFirebaseReportsOptions extends ReportQueryOptions {
  realtime?: boolean;
  autoLoad?: boolean;
}

interface UseFirebaseReportsReturn {
  // Data
  reports: Report[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  stats: ReportStats | null;
  
  // Actions
  createReport: (data: CreateReportData, onProgress?: (index: number, progress: UploadProgress) => void) => Promise<string>;
  updateReport: (id: string, data: UpdateReportData, newImages?: string[], onProgress?: (index: number, progress: UploadProgress) => void) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  getReport: (id: string) => Promise<Report | null>;
  removeImageFromReport: (reportId: string, imageId: string) => Promise<void>;
  
  // Pagination & Refresh
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  
  // Stats
  loadStats: () => Promise<void>;
  statsLoading: boolean;
}

/**
 * Enhanced hook for managing reports with Firebase Firestore and Storage
 */
export const useFirebaseReports = (options: UseFirebaseReportsOptions = {}): UseFirebaseReportsReturn => {
  const {
    userId,
    category,
    status,
    severity,
    limit: pageSize = 20,
    orderBy = 'createdAt',
    orderDirection = 'desc',
    autoLoad = true
  } = options;

  // State
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(autoLoad);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | undefined>();
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  /**
   * Load reports with current filters
   */
  const loadReports = useCallback(async (reset = false) => {
    try {
      if (reset) {
        setLoading(true);
        setError(null);
        setReports([]);
        setLastDoc(undefined);
        setHasMore(true);
      }

      // Check network connectivity
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        throw new Error('No internet connection');
      }

      const queryOptions: ReportQueryOptions = {
        userId,
        category,
        status,
        severity,
        limit: pageSize,
        orderBy,
        orderDirection,
        startAfter: reset ? undefined : lastDoc
      };

      const result = await FirebaseReportService.getReports(queryOptions);

      setReports(prev => reset ? result.reports : [...prev, ...result.reports]);
      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);

    } catch (err) {
      console.error('Load reports error:', err);
      setError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [userId, category, status, severity, pageSize, orderBy, orderDirection, lastDoc]);

  /**
   * Create a new report
   */
  const createReport = useCallback(async (
    data: CreateReportData,
    onProgress?: (index: number, progress: UploadProgress) => void
  ): Promise<string> => {
    try {
      setError(null);
      
      const reportId = await FirebaseReportService.createReport(data, onProgress);
      
      // Refresh reports to include the new one
      await loadReports(true);
      
      return reportId;
    } catch (err) {
      const errorMessage = err.message || 'Failed to create report';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
      throw err;
    }
  }, [loadReports]);

  /**
   * Update an existing report
   */
  const updateReport = useCallback(async (
    id: string,
    data: UpdateReportData,
    newImages?: string[],
    onProgress?: (index: number, progress: UploadProgress) => void
  ): Promise<void> => {
    try {
      setError(null);
      
      await FirebaseReportService.updateReport(id, data, newImages, onProgress);
      
      // Update the report in local state
      setReports(prev => prev.map(report => 
        report.id === id 
          ? { ...report, ...data, updatedAt: new Date() }
          : report
      ));
      
    } catch (err) {
      const errorMessage = err.message || 'Failed to update report';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
      throw err;
    }
  }, []);

  /**
   * Delete a report
   */
  const deleteReport = useCallback(async (id: string): Promise<void> => {
    try {
      setError(null);
      
      await FirebaseReportService.deleteReport(id);
      
      // Remove from local state
      setReports(prev => prev.filter(report => report.id !== id));
      
    } catch (err) {
      const errorMessage = err.message || 'Failed to delete report';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
      throw err;
    }
  }, []);

  /**
   * Get a single report
   */
  const getReport = useCallback(async (id: string): Promise<Report | null> => {
    try {
      setError(null);
      return await FirebaseReportService.getReport(id);
    } catch (err) {
      const errorMessage = err.message || 'Failed to get report';
      setError(errorMessage);
      throw err;
    }
  }, []);

  /**
   * Remove an image from a report
   */
  const removeImageFromReport = useCallback(async (reportId: string, imageId: string): Promise<void> => {
    try {
      setError(null);
      
      await FirebaseReportService.removeImageFromReport(reportId, imageId);
      
      // Update local state
      setReports(prev => prev.map(report => 
        report.id === reportId 
          ? { 
              ...report, 
              images: report.images.filter(img => img.id !== imageId),
              updatedAt: new Date()
            }
          : report
      ));
      
    } catch (err) {
      const errorMessage = err.message || 'Failed to remove image';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
      throw err;
    }
  }, []);

  /**
   * Refresh reports
   */
  const refresh = useCallback(async () => {
    await loadReports(true);
  }, [loadReports]);

  /**
   * Load more reports (pagination)
   */
  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    await loadReports(false);
  }, [hasMore, loading, loadReports]);

  /**
   * Load statistics
   */
  const loadStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const reportStats = await FirebaseReportService.getReportStats(userId);
      setStats(reportStats);
    } catch (err) {
      console.error('Load stats error:', err);
      setError(err.message || 'Failed to load statistics');
    } finally {
      setStatsLoading(false);
    }
  }, [userId]);

  // Auto-load reports on mount and when filters change
  useEffect(() => {
    if (autoLoad) {
      loadReports(true);
    }
  }, [loadReports, autoLoad]);

  return {
    // Data
    reports,
    loading,
    error,
    hasMore,
    stats,
    
    // Actions
    createReport,
    updateReport,
    deleteReport,
    getReport,
    removeImageFromReport,
    
    // Pagination & Refresh
    refresh,
    loadMore,
    
    // Stats
    loadStats,
    statsLoading
  };
};

/**
 * Hook for managing a single report
 */
export const useFirebaseReport = (reportId: string) => {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const reportData = await FirebaseReportService.getReport(reportId);
      setReport(reportData);
      
    } catch (err) {
      console.error('Load report error:', err);
      setError(err.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    if (reportId) {
      loadReport();
    }
  }, [reportId, loadReport]);

  return {
    report,
    loading,
    error,
    refresh: loadReport
  };
};
