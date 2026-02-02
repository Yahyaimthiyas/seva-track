import { View, Text, StyleSheet, FlatList, TouchableOpacity } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useCallback, useMemo, memo } from "react";
import ScreenWrapper from "./screenwrapper";
import { Button } from "./components/ui/Button";
import { Card } from "./components/ui/Card";
import { ReportItemSkeleton } from "./components/ui/SkeletonLoader";
import { theme } from "./design/theme";
import { t } from "./services/multilingual";
import { ErrorBoundary } from "./utils/errorBoundary";
import OptimizedFirebaseService from "./services/optimizedFirebaseService";
import { getReportIcon, getReportColor, normalizeStatus, getStatusColor } from './utils/reportUtils';
import LeaderboardWidget from "./components/leaderboard/LeaderboardWidget";

export default function Home() {
  const router = useRouter();
  const [storedReports, setStoredReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStoredReports = useCallback(async (forceRefresh: boolean = false) => {
    try {
      setLoading(true);
      
      // Use optimized Firebase service with caching
      const reports = await OptimizedFirebaseService.getReports(20, !forceRefresh);
      setStoredReports(reports);
      
    } catch (error) {
      console.error('Error loading reports:', error);
      setStoredReports([]); // Fallback to empty array
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStoredReports();
    }, [loadStoredReports])
  );

  const handleReportPress = useCallback((report: any) => {
    router.push({ pathname: '/report-detail', params: { report: JSON.stringify(report) } });
  }, [router]);

  // Memoized report item component for better performance
  const ReportItem = memo(({ item, onPress }: { item: any; onPress: (item: any) => void }) => {
    const icon = useMemo(() => getReportIcon(item), [item]);
    const color = useMemo(() => getReportColor(item), [item]);
    const normalizedStatus = useMemo(() => normalizeStatus(item.status), [item.status]);
    const statusColor = useMemo(() => getStatusColor(normalizedStatus), [normalizedStatus]);
    
    return (
      <Card style={styles.reportCard}>
        <TouchableOpacity style={styles.reportItem} onPress={() => onPress(item)}>
          <View style={[styles.reportIconContainer, { backgroundColor: color }]}>
            <MaterialCommunityIcons name={icon as any} size={24} color="#FFF" />
          </View>
          <View style={styles.reportTextContainer}>
            <Text style={styles.reportTitle}>{item.title}</Text>
            <Text style={[styles.reportStatus, { color: statusColor }]}>{normalizedStatus}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={theme.colors.neutral[400]} />
        </TouchableOpacity>
      </Card>
    );
  });
  
  ReportItem.displayName = 'ReportItem';

  const renderReportItem = useCallback(({ item }: { item: any }) => (
    <ReportItem item={item} onPress={handleReportPress} />
  ), [ReportItem, handleReportPress]);

  return (
    <ErrorBoundary>
      <ScreenWrapper>
        <View style={styles.header}>
          <Text style={styles.title}>{t('home.welcome', 'Welcome, Citizen!')}</Text>
          <Text style={styles.subtitle}>{t('home.subtitle', 'Let\'s improve Jharkhand together.')}</Text>
        </View>

        <View style={styles.actionsContainer}>
          <Button
            title={t('home.reportNew', 'Report New Issue')}
            onPress={() => router.push("/report")}
            variant="primary"
            icon="alert-plus-outline"
            style={styles.actionButton}
          />
          <Button
            title={t('home.myReports', 'My Reports')}
            onPress={() => router.push("/my-reports")}
            variant="secondary"
            icon="format-list-checks"
            style={styles.actionButton}
          />
        </View>

        <LeaderboardWidget />

        <Text style={styles.sectionTitle}>{t('home.liveReports', 'Live Reports from Jharkhand')}</Text>
        
        {loading && storedReports.length === 0 ? (
          <View style={styles.skeletonContainer}>
            {Array.from({ length: 6 }).map((_, index) => (
              <ReportItemSkeleton key={index} />
            ))}
          </View>
        ) : (
          <FlatList
            data={storedReports}
            renderItem={renderReportItem}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            refreshing={loading && storedReports.length > 0}
            onRefresh={() => loadStoredReports(true)}
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            initialNumToRender={8}
            windowSize={10}
            getItemLayout={(data, index) => ({
              length: 80,
              offset: 80 * index,
              index,
            })}
          />
        )}
      </ScreenWrapper>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold' as const,
    color: '#000080',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold' as const,
    color: '#333',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  listContainer: {
    paddingBottom: 32,
    paddingHorizontal: 16,
  },
  reportCard: {
    marginBottom: 8,
    padding: 0,
  },
  reportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  reportIconContainer: {
    padding: 8,
    borderRadius: 20,
    marginRight: 16,
  },
  reportTextContainer: {
    flex: 1,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '500' as const,
    color: '#333',
  },
  reportStatus: {
    fontSize: 14,
    fontWeight: 'bold' as const,
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: theme.colors.text.secondary,
    fontWeight: '500' as const,
  },
  skeletonContainer: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
});
