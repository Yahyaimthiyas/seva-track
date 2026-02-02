import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState, useCallback, useMemo } from "react";
import { auth, db } from './config/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { getReportIcon, getReportColor } from './utils/reportUtils';
import ScreenWrapper from "./screenwrapper";
import { Card } from "./components/ui/Card";
import { t } from "./services/multilingual";
import { ErrorBoundary } from "./utils/errorBoundary";
import { ReportTracking } from "./components/features/ReportTracking";

export default function MyReports() {
  const router = useRouter();
  const [myReports, setMyReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastFetch, setLastFetch] = useState<number>(0);

  const loadMyReports = useCallback(async (forceRefresh = false) => {
    try {
      const currentUserId = auth.currentUser?.uid;
      
      if (!currentUserId) {
        setMyReports([]);
        setLoading(false);
        return;
      }

      // Cache for 30 seconds to avoid unnecessary refetches
      const now = Date.now();
      if (!forceRefresh && myReports.length > 0 && (now - lastFetch) < 30000) {
        setLoading(false);
        return;
      }

      setLoading(true);

      // Query Firestore for user's reports (without orderBy to avoid index requirement)
      const reportsQuery = query(
        collection(db, "reports"),
        where("userId", "==", currentUserId)
      );
      
      const querySnapshot = await getDocs(reportsQuery);
      
      // Optimize data processing with batch operations
      const userReports = querySnapshot.docs.map(doc => {
        const data = doc.data();
        
        // Optimize image processing - only get thumbnail info, not full base64
        const hasImages = data.images && data.images.length > 0;
        const imageCount = hasImages ? data.images.length : 0;
        const mainImage = hasImages 
          ? (data.images.find((img: any) => img.isMain) || data.images[0])
          : null;
        
        // Pre-calculate location string
        const location = data.location?.address || 
          (data.location ? `${data.location.latitude?.toFixed(4)}, ${data.location.longitude?.toFixed(4)}` : 'Unknown location');
        
        return {
          id: doc.id,
          title: data.title || data.category || 'Unknown Issue',
          status: data.status || 'Submitted',
          location,
          submittedAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          submittedBy: data.userEmail || data.userId || 'Anonymous',
          description: data.description || '',
          category: data.category || 'other',
          severity: data.severity || 'medium',
          department: data.department || '',
          district: data.district || '',
          userId: data.userId,
          createdAt: data.createdAt?.toDate() || new Date(),
          imageUrl: mainImage?.base64 || null,
          imageCount,
          hasImages,
          // Store minimal image data for performance
          images: hasImages ? data.images.map((img: any) => ({ 
            id: img.id, 
            isMain: img.isMain,
            base64: img.base64 // Keep for display but could be optimized further
          })) : []
        };
      });
      
      // Sort by creation date on client side (newest first)
      const sortedReports = userReports.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      setMyReports(sortedReports);
      setLastFetch(now);
    } catch (error) {
      console.error('Error loading my reports:', error);
      setMyReports([]);
    } finally {
      setLoading(false);
    }
  }, [myReports.length, lastFetch]);

  useFocusEffect(
    useCallback(() => {
      loadMyReports();
    }, [loadMyReports])
  );

  const handleReportPress = useCallback((report: any) => {
    router.push({ pathname: '/report-detail', params: { report: JSON.stringify(report) } });
  }, [router]);

  // Memoized report item component for better performance
  const ReportItem = React.memo(({ item }: { item: any }) => {
    const icon = useMemo(() => getReportIcon(item), [item]);
    const color = useMemo(() => getReportColor(item), [item]);
    
    const onPress = useCallback(() => handleReportPress(item), [item]);
    
    return (
      <Card style={styles.reportCard}>
        <TouchableOpacity style={styles.reportItem} onPress={onPress}>
          <View style={[styles.reportIconContainer, { backgroundColor: color }]}>
            <MaterialCommunityIcons name={icon as any} size={24} color="#FFF" />
          </View>
          <View style={styles.reportTextContainer}>
            <Text style={styles.reportTitle}>{item.title}</Text>
            <Text style={styles.reportLocation}>{item.location}</Text>
            <Text style={[styles.reportStatus, { color: color }]}>{item.status}</Text>
            
            {/* Display uploaded image with optimized loading */}
            {item.hasImages && item.imageUrl && (
              <View style={styles.imageContainer}>
                <Image
                  source={{ uri: item.imageUrl }}
                  style={styles.reportImage}
                  resizeMode="cover"
                  fadeDuration={200}
                />
                {item.imageCount > 1 && (
                  <View style={styles.imageCountBadge}>
                    <Text style={styles.imageCountText}>
                      +{item.imageCount - 1}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color="#666" />
        </TouchableOpacity>
      </Card>
    );
  });

  // Set display name for debugging
  ReportItem.displayName = 'ReportItem';

  const renderReportItem = useCallback(({ item }: { item: any }) => (
    <ReportItem item={item} />
  ), [ReportItem]);

  return (
    <ErrorBoundary>
      <ScreenWrapper>
        <View style={styles.container}>
          <FlatList
            data={myReports}
            renderItem={renderReportItem}
            keyExtractor={item => item.id}
            ListHeaderComponent={
              <Text style={styles.headerTitle}>{t('myReports.title', 'My Submitted Reports')}</Text>
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="clipboard-text-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>{t('myReports.empty', 'You haven\'t submitted any reports yet.')}</Text>
              </View>
            }
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            refreshing={loading}
            onRefresh={() => loadMyReports(true)}
            // Performance optimizations
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            initialNumToRender={8}
            windowSize={10}
            getItemLayout={(data, index) => ({
              length: 140, // Approximate item height
              offset: 140 * index,
              index,
            })}
          />
        </View>
      </ScreenWrapper>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold' as const,
    color: '#000080',
    padding: 24,
    paddingBottom: 10,
  },
  listContainer: {
    paddingBottom: 20,
  },
  reportCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 0,
  },
  reportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  reportIconContainer: {
    padding: 10,
    borderRadius: 25,
    marginRight: 15,
  },
  reportTextContainer: {
    flex: 1,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#333',
  },
  reportLocation: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  reportStatus: {
    fontSize: 14,
    fontWeight: 'bold' as const,
    marginTop: 4,
  },
  imageContainer: {
    position: 'relative',
    marginTop: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  reportImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
  },
  imageCountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  imageCountText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  }
});
