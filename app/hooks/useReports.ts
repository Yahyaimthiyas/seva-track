import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import NetInfo from "@react-native-community/netinfo";
import { db } from '../config/firebase';
import { collection, query, where, orderBy, onSnapshot, limit } from 'firebase/firestore';

interface Report {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  location: {
    latitude: number;
    longitude: number;
  };
  imageUrl?: string;
  createdAt: Date;
  userId: string;
}

interface UseReportsOptions {
  userId?: string;
  category?: string;
  status?: string;
  limit?: number;
  realtime?: boolean;
}

interface UseReportsReturn {
  reports: Report[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  hasMore: boolean;
}

/**
 * Custom hook for managing reports with caching, pagination, and real-time updates
 */
export const useReports = (options: UseReportsOptions = {}): UseReportsReturn => {
  const {
    userId,
    category,
    status,
    limit: pageSize = 20,
    realtime = false,
  } = options;

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<any>(null);

  const buildQuery = useCallback(() => {
    let q = query(collection(db, 'reports'));

    // Add filters
    if (userId) {
      q = query(q, where('userId', '==', userId));
    }
    if (category) {
      q = query(q, where('category', '==', category));
    }
    if (status) {
      q = query(q, where('status', '==', status));
    }

    // Add ordering and limit
    q = query(q, orderBy('createdAt', 'desc'), limit(pageSize));

    return q;
  }, [userId, category, status, pageSize]);

  const loadReports = useCallback(async (reset = false) => {
    try {
      if (reset) {
        setLoading(true);
        setError(null);
        setReports([]);
        setLastDoc(null);
        setHasMore(true);
      }

      const q = buildQuery();
      
      if (realtime) {
        // Set up real-time listener
        const unsubscribe = onSnapshot(
          q,
          (snapshot) => {
            const newReports = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data(),
              createdAt: doc.data().createdAt?.toDate() || new Date(),
            })) as Report[];

            setReports(newReports);
            setHasMore(snapshot.docs.length === pageSize);
            setLoading(false);
          },
          (error) => {
            console.error('Real-time reports error:', error);
            setError('Failed to load reports');
            setLoading(false);
          }
        );

        return unsubscribe;
      } else {
        // One-time fetch
        const snapshot = await q.get();
        const newReports = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as Report[];

        setReports(prev => reset ? newReports : [...prev, ...newReports]);
        setHasMore(snapshot.docs.length === pageSize);
        setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
        setLoading(false);
      }
    } catch (err) {
      console.error('Load reports error:', err);
      setError('Failed to load reports');
      setLoading(false);
    }
  }, [buildQuery, realtime, pageSize]);

  const refresh = useCallback(async () => {
    await loadReports(true);
  }, [loadReports]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;

    try {
      setLoading(true);
      
      let q = buildQuery();
      if (lastDoc) {
        q = query(q, startAfter(lastDoc));
      }

      const snapshot = await q.get();
      const newReports = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      })) as Report[];

      setReports(prev => [...prev, ...newReports]);
      setHasMore(snapshot.docs.length === pageSize);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
    } catch (err) {
      console.error('Load more error:', err);
      setError('Failed to load more reports');
    } finally {
      setLoading(false);
    }
  }, [buildQuery, hasMore, loading, lastDoc, pageSize]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const initializeReports = async () => {
      const netState = await NetInfo.fetch();
      
      if (!netState.isConnected) {
        setError('No internet connection');
        setLoading(false);
        return;
      }

      const result = await loadReports(true);
      if (typeof result === 'function') {
        unsubscribe = result;
      }
    };

    initializeReports();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [loadReports]);

  return {
    reports,
    loading,
    error,
    refresh,
    loadMore,
    hasMore,
  };
};
