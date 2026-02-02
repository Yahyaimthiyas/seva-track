import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFirestoreReports } from '../../hooks/useFirestoreReports';
import { Report, ReportQueryOptions } from '../../services/firestoreReportService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';
import { auth } from '../../config/firebase';

const { width } = Dimensions.get('window');

interface ReportsPageProps {
  showUserReportsOnly?: boolean;
  showFilters?: boolean;
  onReportPress?: (report: Report) => void;
}

/**
 * Comprehensive Reports Page Component
 * Displays all submitted reports from Firestore database
 */
export const ReportsPage: React.FC<ReportsPageProps> = ({
  showUserReportsOnly = false,
  showFilters = true,
  onReportPress
}) => {
  const router = useRouter();
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');

  // Initialize query options
  const initialOptions: ReportQueryOptions = useMemo(() => ({
    userId: showUserReportsOnly ? auth.currentUser?.uid : undefined,
    limit: 20,
    orderBy: 'createdAt',
    orderDirection: 'desc'
  }), [showUserReportsOnly]);

  const {
    reports,
    loading,
    error,
    hasMore,
    stats,
    statsLoading,
    refresh,
    loadMore,
    filterReports,
    deleteReport
  } = useFirestoreReports(initialOptions);

  /**
   * Handle filter changes
   */
  const handleFilterChange = useCallback(async (
    category?: string,
    status?: string,
    severity?: string
  ) => {
    const options: ReportQueryOptions = {
      ...initialOptions,
      category: category !== 'all' ? category : undefined,
      status: status !== 'all' ? status : undefined,
      severity: severity !== 'all' ? severity : undefined
    };

    await filterReports(options);
  }, [filterReports, initialOptions]);

  /**
   * Handle report press
   */
  const handleReportPress = useCallback((report: Report) => {
    if (onReportPress) {
      onReportPress(report);
    } else {
      router.push(`/report-detail/${report.id}` as any);
    }
  }, [onReportPress, router]);

  /**
   * Handle report deletion
   */
  const handleDeleteReport = useCallback((report: Report) => {
    Alert.alert(
      'Delete Report',
      'Are you sure you want to delete this report? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteReport(report.id!);
              Alert.alert('Success', 'Report deleted successfully');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete report');
            }
          }
        }
      ]
    );
  }, [deleteReport]);

  /**
   * Get severity color
   */
  const getSeverityColor = (severity: string): string => {
    switch (severity) {
      case 'critical': return theme.colors.semantic.error;
      case 'high': return theme.colors.semantic.warning;
      case 'medium': return theme.colors.primary.orange;
      case 'low': return theme.colors.primary.green;
      default: return theme.colors.text.secondary;
    }
  };

  /**
   * Get status color
   */
  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'pending': return theme.colors.semantic.warning;
      case 'in_progress': return theme.colors.primary.blue;
      case 'resolved': return theme.colors.primary.green;
      case 'rejected': return theme.colors.semantic.error;
      default: return theme.colors.text.secondary;
    }
  };

  /**
   * Format date
   */
  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  /**
   * Render report card
   */
  const renderReportCard = ({ item: report }: { item: Report }) => {
    const mainImage = report.images.find(img => img.isMain) || report.images[0];
    const canDelete = showUserReportsOnly && report.userId === auth.currentUser?.uid;

    return (
      <Card style={styles.reportCard}>
        <TouchableOpacity
          style={styles.reportContent}
          onPress={() => handleReportPress(report)}
          activeOpacity={0.7}
        >
          {/* Header */}
          <View style={styles.reportHeader}>
            <View style={styles.reportTitleContainer}>
              <Text style={styles.reportTitle} numberOfLines={2}>
                {report.title}
              </Text>
              <Text style={styles.reportCategory}>{report.category}</Text>
            </View>
            
            {canDelete && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDeleteReport(report)}
              >
                <MaterialCommunityIcons 
                  name="delete" 
                  size={20} 
                  color={theme.colors.semantic.error} 
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Image */}
          {mainImage && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: mainImage.base64 }}
                style={styles.reportImage}
                resizeMode="cover"
              />
              {report.images.length > 1 && (
                <View style={styles.imageCountBadge}>
                  <Text style={styles.imageCountText}>
                    +{report.images.length - 1}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Description */}
          <Text style={styles.reportDescription} numberOfLines={3}>
            {report.description}
          </Text>

          {/* Status and Severity */}
          <View style={styles.statusContainer}>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(report.status) }]}>
              <Text style={styles.statusText}>
                {report.status.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
            
            <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(report.severity) }]}>
              <Text style={styles.severityText}>
                {report.severity.toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Location and Date */}
          <View style={styles.metaContainer}>
            <View style={styles.locationContainer}>
              <MaterialCommunityIcons 
                name="map-marker" 
                size={16} 
                color={theme.colors.text.secondary} 
              />
              <Text style={styles.locationText} numberOfLines={1}>
                {report.location.address || `${report.location.latitude.toFixed(4)}, ${report.location.longitude.toFixed(4)}`}
              </Text>
            </View>
            
            <Text style={styles.dateText}>
              {formatDate(report.createdAt)}
            </Text>
          </View>

          {/* User Info */}
          {!showUserReportsOnly && (
            <View style={styles.userContainer}>
              <MaterialCommunityIcons 
                name="account" 
                size={16} 
                color={theme.colors.text.secondary} 
              />
              <Text style={styles.userText}>
                {report.userEmail || 'Anonymous'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </Card>
    );
  };

  /**
   * Render filter buttons
   */
  const renderFilters = () => {
    if (!showFilters) return null;

    const categories = ['all', 'streetlight', 'pothole', 'garbage', 'water', 'electricity'];
    const statuses = ['all', 'pending', 'in_progress', 'resolved', 'rejected'];
    const severities = ['all', 'low', 'medium', 'high', 'critical'];

    return (
      <View style={styles.filtersContainer}>
        {/* Category Filter */}
        <Text style={styles.filterLabel}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {categories.map(category => (
            <TouchableOpacity
              key={category}
              style={[
                styles.filterButton,
                selectedFilter === category && styles.filterButtonActive
              ]}
              onPress={() => {
                setSelectedFilter(category);
                handleFilterChange(category, selectedStatus, selectedSeverity);
              }}
            >
              <Text style={[
                styles.filterButtonText,
                selectedFilter === category && styles.filterButtonTextActive
              ]}>
                {category === 'all' ? 'All' : category.charAt(0).toUpperCase() + category.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Status Filter */}
        <Text style={styles.filterLabel}>Status</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {statuses.map(status => (
            <TouchableOpacity
              key={status}
              style={[
                styles.filterButton,
                selectedStatus === status && styles.filterButtonActive
              ]}
              onPress={() => {
                setSelectedStatus(status);
                handleFilterChange(selectedFilter, status, selectedSeverity);
              }}
            >
              <Text style={[
                styles.filterButtonText,
                selectedStatus === status && styles.filterButtonTextActive
              ]}>
                {status === 'all' ? 'All' : status.replace('_', ' ').charAt(0).toUpperCase() + status.replace('_', ' ').slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  /**
   * Render statistics
   */
  const renderStats = () => {
    if (!stats || statsLoading) return null;

    return (
      <Card style={styles.statsCard}>
        <Text style={styles.statsTitle}>Report Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.colors.semantic.warning }]}>
              {stats.pending}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.colors.primary.blue }]}>
              {stats.inProgress}
            </Text>
            <Text style={styles.statLabel}>In Progress</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.colors.primary.green }]}>
              {stats.resolved}
            </Text>
            <Text style={styles.statLabel}>Resolved</Text>
          </View>
        </View>
      </Card>
    );
  };

  /**
   * Render empty state
   */
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons 
        name="file-document-outline" 
        size={64} 
        color={theme.colors.text.tertiary} 
      />
      <Text style={styles.emptyTitle}>No Reports Found</Text>
      <Text style={styles.emptySubtitle}>
        {showUserReportsOnly 
          ? "You haven't submitted any reports yet" 
          : "No reports match your current filters"}
      </Text>
      {showUserReportsOnly && (
        <Button
          title="Create Report"
          onPress={() => router.push('/create-report' as any)}
          style={styles.createButton}
        />
      )}
    </View>
  );

  /**
   * Render error state
   */
  const renderError = () => (
    <View style={styles.errorContainer}>
      <MaterialCommunityIcons 
        name="alert-circle" 
        size={64} 
        color={theme.colors.semantic.error} 
      />
      <Text style={styles.errorTitle}>Error Loading Reports</Text>
      <Text style={styles.errorSubtitle}>{error}</Text>
      <Button
        title="Retry"
        onPress={refresh}
        style={styles.retryButton}
      />
    </View>
  );

  if (error) {
    return renderError();
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {showUserReportsOnly ? 'My Reports' : 'All Reports'}
        </Text>
        <TouchableOpacity onPress={refresh} disabled={loading}>
          <MaterialCommunityIcons 
            name="refresh" 
            size={24} 
            color={loading ? theme.colors.text.tertiary : theme.colors.primary.green} 
          />
        </TouchableOpacity>
      </View>

      {/* Statistics */}
      {renderStats()}

      {/* Filters */}
      {renderFilters()}

      {/* Reports List */}
      <FlatList
        data={reports}
        renderItem={renderReportCard}
        keyExtractor={(item) => item.id || ''}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refresh}
            colors={[theme.colors.primary.green]}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.1}
        ListEmptyComponent={loading ? null : renderEmptyState()}
        ListFooterComponent={
          hasMore && !loading ? (
            <View style={styles.loadMoreContainer}>
              <ActivityIndicator size="small" color={theme.colors.primary.green} />
              <Text style={styles.loadMoreText}>Loading more reports...</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  headerTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  statsCard: {
    margin: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  statsTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
  },
  statLabel: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.xs,
  },
  filtersContainer: {
    backgroundColor: theme.colors.background.primary,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  filterLabel: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  filterScroll: {
    marginBottom: theme.spacing.sm,
  },
  filterButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  filterButtonText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  filterButtonTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  listContainer: {
    padding: theme.spacing.md,
  },
  reportCard: {
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  reportContent: {
    padding: theme.spacing.md,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  reportTitleContainer: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  reportTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  reportCategory: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    textTransform: 'capitalize',
  },
  deleteButton: {
    padding: theme.spacing.sm,
  },
  imageContainer: {
    position: 'relative',
    marginBottom: theme.spacing.md,
  },
  reportImage: {
    width: '100%',
    height: 200,
    borderRadius: theme.borderRadius.md,
  },
  imageCountBadge: {
    position: 'absolute',
    top: theme.spacing.sm,
    right: theme.spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  imageCountText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
  },
  reportDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  statusContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.sm,
  },
  statusText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: '600',
  },
  severityBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  severityText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: '600',
  },
  metaContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: theme.spacing.md,
  },
  locationText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  dateText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: theme.spacing.xl * 2,
  },
  emptyTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  emptySubtitle: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  createButton: {
    marginTop: theme.spacing.md,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: theme.spacing.xl * 2,
  },
  errorTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.semantic.error,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  errorSubtitle: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  retryButton: {
    marginTop: theme.spacing.md,
  },
  loadMoreContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
  },
  loadMoreText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
  },
});

export default ReportsPage;
