import { useState, useEffect, useCallback } from 'react';
import { LeaderboardService, UserContribution, LeaderboardStats } from '../services/leaderboardService';
import { Unsubscribe } from 'firebase/firestore';

export interface UseLeaderboardOptions {
  limit?: number;
  realTime?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

export interface UseLeaderboardReturn {
  contributors: UserContribution[];
  stats: LeaderboardStats | null;
  currentUserRanking: UserContribution | null;
  loading: boolean;
  error: string | null;
  refreshLeaderboard: () => Promise<void>;
  loadMore: () => Promise<void>;
  hasMore: boolean;
}

/**
 * Custom hook for managing leaderboard data
 */
export function useLeaderboard(options: UseLeaderboardOptions = {}): UseLeaderboardReturn {
  const {
    limit = 10,
    realTime = true,
    autoRefresh = false,
    refreshInterval = 30000 // 30 seconds
  } = options;

  const [contributors, setContributors] = useState<UserContribution[]>([]);
  const [stats, setStats] = useState<LeaderboardStats | null>(null);
  const [currentUserRanking, setCurrentUserRanking] = useState<UserContribution | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentLimit, setCurrentLimit] = useState(limit);
  const [hasMore, setHasMore] = useState(true);

  // Fetch leaderboard data
  const fetchLeaderboard = useCallback(async (limitCount: number = currentLimit) => {
    try {
      setError(null);
      const data = await LeaderboardService.getLeaderboard(limitCount);
      setContributors(data.contributors);
      setStats(data.stats);
      
      // Check if there are more contributors
      if (limitCount > 0) {
        const allData = await LeaderboardService.getLeaderboard(0);
        setHasMore(data.contributors.length < allData.contributors.length);
      } else {
        setHasMore(false);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch leaderboard');
      console.error('Error fetching leaderboard:', err);
    }
  }, [currentLimit]);

  // Fetch current user ranking
  const fetchCurrentUserRanking = useCallback(async () => {
    try {
      const ranking = await LeaderboardService.getCurrentUserRanking();
      setCurrentUserRanking(ranking);
    } catch (err) {
      console.error('Error fetching current user ranking:', err);
    }
  }, []);

  // Refresh leaderboard
  const refreshLeaderboard = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      fetchLeaderboard(currentLimit),
      fetchCurrentUserRanking()
    ]);
    setLoading(false);
  }, [fetchLeaderboard, fetchCurrentUserRanking, currentLimit]);

  // Load more contributors
  const loadMore = useCallback(async () => {
    if (!hasMore) return;
    
    const newLimit = currentLimit + 10;
    setCurrentLimit(newLimit);
    await fetchLeaderboard(newLimit);
  }, [hasMore, currentLimit, fetchLeaderboard]);

  // Initial load
  useEffect(() => {
    refreshLeaderboard();
  }, []);

  // Real-time updates
  useEffect(() => {
    if (!realTime) return;

    let unsubscribe: Unsubscribe | null = null;

    const setupRealTimeUpdates = () => {
      unsubscribe = LeaderboardService.subscribeToLeaderboard(
        (data) => {
          setContributors(data.contributors);
          setStats(data.stats);
          setError(null);
          
          // Update current user ranking
          fetchCurrentUserRanking();
        },
        currentLimit
      );
    };

    setupRealTimeUpdates();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [realTime, currentLimit, fetchCurrentUserRanking]);

  // Auto refresh
  useEffect(() => {
    if (!autoRefresh || realTime) return;

    const interval = setInterval(() => {
      refreshLeaderboard();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, realTime, refreshInterval, refreshLeaderboard]);

  return {
    contributors,
    stats,
    currentUserRanking,
    loading,
    error,
    refreshLeaderboard,
    loadMore,
    hasMore
  };
}

/**
 * Hook for getting user contribution history
 */
export function useUserContributionHistory(userId?: string) {
  const [history, setHistory] = useState<{
    totalReports: number;
    resolvedReports: number;
    pendingReports: number;
    recentReports: any[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (targetUserId: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const historyData = await LeaderboardService.getUserContributionHistory(targetUserId);
      setHistory(historyData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch user history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      fetchHistory(userId);
    }
  }, [userId, fetchHistory]);

  return {
    history,
    loading,
    error,
    refetch: userId ? () => fetchHistory(userId) : undefined
  };
}
