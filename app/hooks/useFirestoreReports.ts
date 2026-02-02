import { useState, useEffect, useCallback } from 'react';
import { 
  FirestoreReportService, 
  Report, 
  ReportQueryOptions, 
  ReportQueryResult,
  ReportStats 
} from '../services/firestoreReportService';
import { auth } from '../config/firebase';
import { QueryDocumentSnapshot } from 'firebase/firestore';

export interface UseFirestoreReportsResult {
  // Data
  reports: Report[];
  loading: boolean;
  error: string | null;
  
  // Pagination
  hasMore: boolean;
  lastDoc: QueryDocumentSnapshot | undefined;
  
  // Statistics
  stats: ReportStats | null;
  statsLoading: boolean;
  
  // Actions
  createReport: (data: any, onProgress?: (step: string, progress: number) => void) => Promise<string>;
  updateReport: (id: string, data: any) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  getReport: (id: string) => Promise<Report | null>;
  removeImageFromReport: (reportId: string, imageId: string) => Promise<void>;
  
  // Utility functions
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  loadStats: () => Promise<void>;
  filterReports: (options: ReportQueryOptions) => Promise<void>;
}

/**
 * React hook for managing Firestore reports
 */
export const useFirestoreReports = (
  initialOptions: ReportQueryOptions = {}
): UseFirestoreReportsResult => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | undefined>();
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [queryOptions, setQueryOptions] = useState<ReportQueryOptions>(initialOptions);

  /**
   * Load reports from Firestore
   */
  const loadReports = useCallback(async (
    options: ReportQueryOptions = queryOptions,
    append: boolean = false
  ) => {
    try {
      setLoading(true);
      setError(null);

      const result: ReportQueryResult = await FirestoreReportService.getReports({
        ...options,
        startAfter: append ? lastDoc : undefined
      });

      if (append) {
        setReports(prev => [...prev, ...result.reports]);
      } else {
        setReports(result.reports);
      }

      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);

    } catch (err: any) {
      console.error('Error loading reports:', err);
      setError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []); // Removed dependencies to prevent infinite loops

  /**
   * Load report statistics
   */
  const loadStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const reportStats = await FirestoreReportService.getReportStats(
        queryOptions.userId || auth.currentUser?.uid
      );
      setStats(reportStats);
    } catch (err: any) {
      console.error('Error loading stats:', err);
    } finally {
      setStatsLoading(false);
    }
  }, [queryOptions.userId]);

  /**
   * Create a new report
   */
  const createReport = useCallback(async (
    data: any,
    onProgress?: (step: string, progress: number) => void
  ): Promise<string> => {
    try {
      const reportId = await FirestoreReportService.createReport(data, onProgress);
      
      // Refresh the list to include the new report
      await loadReports(queryOptions, false);
      await loadStats();
      
      return reportId;
    } catch (err: any) {
      console.error('Error creating report:', err);
      throw err;
    }
  }, [loadReports, loadStats, queryOptions]);

  /**
   * Update an existing report
   */
  const updateReport = useCallback(async (id: string, data: any): Promise<void> => {
    try {
      await FirestoreReportService.updateReport(id, data);
      
      // Update the report in local state
      setReports(prev => prev.map(report => 
        report.id === id 
          ? { ...report, ...data, updatedAt: new Date() }
          : report
      ));
      
      await loadStats();
    } catch (err: any) {
      console.error('Error updating report:', err);
      throw err;
    }
  }, [loadStats]);

  /**
   * Delete a report
   */
  const deleteReport = useCallback(async (id: string): Promise<void> => {
    try {
      await FirestoreReportService.deleteReport(id);
      
      // Remove from local state
      setReports(prev => prev.filter(report => report.id !== id));
      
      await loadStats();
    } catch (err: any) {
      console.error('Error deleting report:', err);
      throw err;
    }
  }, [loadStats]);

  /**
   * Get a single report
   */
  const getReport = useCallback(async (id: string): Promise<Report | null> => {
    try {
      return await FirestoreReportService.getReport(id);
    } catch (err: any) {
      console.error('Error getting report:', err);
      throw err;
    }
  }, []);

  /**
   * Remove image from report
   */
  const removeImageFromReport = useCallback(async (
    reportId: string, 
    imageId: string
  ): Promise<void> => {
    try {
      await FirestoreReportService.removeImageFromReport(reportId, imageId);
      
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
    } catch (err: any) {
      console.error('Error removing image:', err);
      throw err;
    }
  }, []);

  /**
   * Refresh reports
   */
  const refresh = useCallback(async (): Promise<void> => {
    setLastDoc(undefined);
    setHasMore(true);
    await loadReports(queryOptions, false);
  }, []); // Removed dependencies to prevent infinite loops

  /**
   * Load more reports (pagination)
   */
  const loadMore = useCallback(async (): Promise<void> => {
    if (hasMore && !loading) {
      await loadReports(queryOptions, true);
    }
  }, [hasMore, loading]); // Removed loadReports and queryOptions to prevent loops

  /**
   * Filter reports with new options
   */
  const filterReports = useCallback(async (options: ReportQueryOptions): Promise<void> => {
    setQueryOptions(options);
    setLastDoc(undefined);
    setHasMore(true);
    await loadReports(options, false);
  }, []); // Removed loadReports dependency to prevent loops

  // Initial load
  useEffect(() => {
    loadReports();
    loadStats();
  }, []);

  // Reload when query options change (excluding loadReports from deps to prevent infinite loop)
  useEffect(() => {
    if (Object.keys(queryOptions).length > 0) {
      loadReports(queryOptions, false);
    }
  }, [queryOptions]);

  return {
    // Data
    reports,
    loading,
    error,
    
    // Pagination
    hasMore,
    lastDoc,
    
    // Statistics
    stats,
    statsLoading,
    
    // Actions
    createReport,
    updateReport,
    deleteReport,
    getReport,
    removeImageFromReport,
    
    // Utility functions
    refresh,
    loadMore,
    loadStats,
    filterReports
  };
};

/**
 * Hook for managing a single report
 */
export const useFirestoreReport = (reportId: string) => {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!reportId) return;
    
    try {
      setLoading(true);
      setError(null);
      const reportData = await FirestoreReportService.getReport(reportId);
      setReport(reportData);
    } catch (err: any) {
      console.error('Error loading report:', err);
      setError(err.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  const updateReport = useCallback(async (data: any): Promise<void> => {
    if (!reportId) return;
    
    try {
      await FirestoreReportService.updateReport(reportId, data);
      await loadReport(); // Reload to get updated data
    } catch (err: any) {
      console.error('Error updating report:', err);
      throw err;
    }
  }, [reportId, loadReport]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return {
    report,
    loading,
    error,
    updateReport,
    refresh: loadReport
  };
};
