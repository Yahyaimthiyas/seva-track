import { useState, useEffect, useCallback } from 'react';
import { auth } from '../config/firebase';
import { 
  FeedbackService, 
  ReportFeedback, 
  FeedbackStats, 
  CreateFeedbackData,
  FeedbackQueryOptions 
} from '../services/feedbackService';

interface UseFeedbackOptions {
  reportId?: string;
  userId?: string;
  autoLoad?: boolean;
  realTimeUpdates?: boolean;
}

interface UseFeedbackReturn {
  feedbacks: ReportFeedback[];
  stats: FeedbackStats | null;
  userFeedback: ReportFeedback | null;
  loading: boolean;
  error: string | null;
  hasUserFeedback: boolean;
  averageRating: number;
  totalFeedbacks: number;
  
  // Actions
  createFeedback: (data: CreateFeedbackData) => Promise<string>;
  updateFeedback: (feedbackId: string, data: Partial<CreateFeedbackData>) => Promise<void>;
  markHelpful: (feedbackId: string) => Promise<void>;
  refreshFeedbacks: () => Promise<void>;
  loadStats: () => Promise<void>;
  getUserFeedbackForReport: (reportId: string) => Promise<ReportFeedback | null>;
}

export const useFeedback = (options: UseFeedbackOptions = {}): UseFeedbackReturn => {
  const { reportId, userId, autoLoad = true, realTimeUpdates = false } = options;
  
  const [feedbacks, setFeedbacks] = useState<ReportFeedback[]>([]);
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [userFeedback, setUserFeedback] = useState<ReportFeedback | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Computed values
  const hasUserFeedback = userFeedback !== null;
  const averageRating = feedbacks.length > 0 
    ? feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length 
    : 0;
  const totalFeedbacks = feedbacks.length;

  // Load feedbacks based on options
  const loadFeedbacks = useCallback(async () => {
    if (!autoLoad) return;

    try {
      setLoading(true);
      setError(null);

      const queryOptions: FeedbackQueryOptions = {};
      if (reportId) queryOptions.reportId = reportId;
      if (userId) queryOptions.userId = userId;

      const result = await FeedbackService.getFeedbacks(queryOptions);
      setFeedbacks(result);

      // Load user's feedback for the specific report if reportId is provided
      if (reportId && auth.currentUser) {
        const userFeedbackResult = await FeedbackService.getUserFeedbackForReport(
          reportId, 
          auth.currentUser.uid
        );
        setUserFeedback(userFeedbackResult);
      }

    } catch (err) {
      console.error('Error loading feedbacks:', err);
      setError(err instanceof Error ? err.message : 'Failed to load feedbacks');
    } finally {
      setLoading(false);
    }
  }, [reportId, userId, autoLoad]);

  // Load feedback statistics
  const loadStats = useCallback(async () => {
    try {
      const statsResult = await FeedbackService.getFeedbackStats();
      setStats(statsResult);
    } catch (err) {
      console.error('Error loading feedback stats:', err);
      setError(err instanceof Error ? err.message : 'Failed to load feedback statistics');
    }
  }, []);

  // Create new feedback
  const createFeedback = useCallback(async (data: CreateFeedbackData): Promise<string> => {
    try {
      setError(null);
      const feedbackId = await FeedbackService.createFeedback(data);
      
      // Refresh feedbacks after creation
      await loadFeedbacks();
      
      return feedbackId;
    } catch (err) {
      console.error('Error creating feedback:', err);
      setError(err instanceof Error ? err.message : 'Failed to create feedback');
      throw err;
    }
  }, [loadFeedbacks]);

  // Update existing feedback
  const updateFeedback = useCallback(async (
    feedbackId: string, 
    data: Partial<CreateFeedbackData>
  ): Promise<void> => {
    try {
      setError(null);
      await FeedbackService.updateFeedback(feedbackId, data);
      
      // Refresh feedbacks after update
      await loadFeedbacks();
    } catch (err) {
      console.error('Error updating feedback:', err);
      setError(err instanceof Error ? err.message : 'Failed to update feedback');
      throw err;
    }
  }, [loadFeedbacks]);

  // Mark feedback as helpful
  const markHelpful = useCallback(async (feedbackId: string): Promise<void> => {
    try {
      setError(null);
      await FeedbackService.markFeedbackHelpful(feedbackId);
      
      // Update the local state optimistically
      setFeedbacks(prev => prev.map(feedback => 
        feedback.id === feedbackId 
          ? { ...feedback, helpfulCount: (feedback.helpfulCount || 0) + 1 }
          : feedback
      ));
    } catch (err) {
      console.error('Error marking feedback as helpful:', err);
      setError(err instanceof Error ? err.message : 'Failed to mark feedback as helpful');
      
      // Revert optimistic update on error
      await loadFeedbacks();
      throw err;
    }
  }, [loadFeedbacks]);

  // Refresh feedbacks manually
  const refreshFeedbacks = useCallback(async () => {
    await loadFeedbacks();
  }, [loadFeedbacks]);

  // Get user's feedback for a specific report
  const getUserFeedbackForReport = useCallback(async (reportId: string): Promise<ReportFeedback | null> => {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated');
      }

      const result = await FeedbackService.getUserFeedbackForReport(reportId, auth.currentUser.uid);
      return result;
    } catch (err) {
      console.error('Error getting user feedback for report:', err);
      setError(err instanceof Error ? err.message : 'Failed to get user feedback');
      return null;
    }
  }, []);

  // Set up real-time updates if enabled
  useEffect(() => {
    if (!realTimeUpdates || !reportId) return;

    const unsubscribe = FeedbackService.subscribeToReportFeedbacks(reportId, (updatedFeedbacks) => {
      setFeedbacks(updatedFeedbacks);
    });

    return unsubscribe;
  }, [realTimeUpdates, reportId]);

  // Load initial data
  useEffect(() => {
    if (autoLoad) {
      loadFeedbacks();
    }
  }, [loadFeedbacks, autoLoad]);

  // Clear error after some time
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  return {
    feedbacks,
    stats,
    userFeedback,
    loading,
    error,
    hasUserFeedback,
    averageRating,
    totalFeedbacks,
    
    // Actions
    createFeedback,
    updateFeedback,
    markHelpful,
    refreshFeedbacks,
    loadStats,
    getUserFeedbackForReport
  };
};

// Hook for feedback statistics only
export const useFeedbackStats = () => {
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await FeedbackService.getFeedbackStats();
      setStats(result);
    } catch (err) {
      console.error('Error loading feedback stats:', err);
      setError(err instanceof Error ? err.message : 'Failed to load feedback statistics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return {
    stats,
    loading,
    error,
    refreshStats: loadStats
  };
};

// Hook for checking if user can provide feedback for a report
export const useCanProvideFeedback = (reportId: string, reportStatus: string) => {
  const [canProvideFeedback, setCanProvideFeedback] = useState(false);
  const [hasExistingFeedback, setHasExistingFeedback] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkFeedbackEligibility = async () => {
      try {
        setLoading(true);
        
        // Can only provide feedback for resolved reports
        if (reportStatus !== 'resolved') {
          setCanProvideFeedback(false);
          setHasExistingFeedback(false);
          return;
        }

        // Check if user already provided feedback
        if (auth.currentUser) {
          const existingFeedback = await FeedbackService.getUserFeedbackForReport(
            reportId, 
            auth.currentUser.uid
          );
          
          setHasExistingFeedback(!!existingFeedback);
          setCanProvideFeedback(!existingFeedback); // Can provide feedback if no existing feedback
        } else {
          setCanProvideFeedback(false);
          setHasExistingFeedback(false);
        }
      } catch (error) {
        console.error('Error checking feedback eligibility:', error);
        setCanProvideFeedback(false);
        setHasExistingFeedback(false);
      } finally {
        setLoading(false);
      }
    };

    if (reportId && reportStatus) {
      checkFeedbackEligibility();
    }
  }, [reportId, reportStatus]);

  return {
    canProvideFeedback,
    hasExistingFeedback,
    loading
  };
};
