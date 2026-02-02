import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
  RefreshControl
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFirebaseReports } from '../../hooks/useFirebaseReports';
import { FirebaseReportService, Report } from '../../services/firebaseReportService';
import { ImageCompressionService } from '../../services/imageCompressionService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';

/**
 * Example component demonstrating Firebase Reports usage
 */
export const FirebaseReportsExample: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [compressionStats, setCompressionStats] = useState<string>('');

  // Use the Firebase reports hook
  const {
    reports,
    loading,
    error,
    createReport,
    updateReport,
    deleteReport,
    refresh,
    loadMore,
    hasMore,
    loadStats,
    stats,
    statsLoading
  } = useFirebaseReports({
    category: selectedCategory === 'all' ? undefined : selectedCategory,
    limit: 10,
    realtime: true // Enable real-time updates
  });

  // Example: Create a sample report
  const handleCreateSampleReport = async () => {
    try {
      const sampleImageUri = 'https://via.placeholder.com/400x300.jpg'; // Placeholder image
      
      // Compress image first (in real app, this would be a local image)
      Alert.alert('Info', 'In a real app, you would select images from the device');
      
      const reportId = await createReport({
        title: `Sample Report ${Date.now()}`,
        description: 'This is a sample report created for demonstration purposes.',
        category: 'pothole',
        severity: 'medium',
        location: {
          latitude: 40.7128,
          longitude: -74.0060,
          address: '123 Demo Street, Sample City'
        },
        imageUris: [], // In real app: [compressedImageUri]
        tags: ['demo', 'sample'],
        metadata: {
          createdFrom: 'example_component',
          version: '1.0.0'
        }
      });

      Alert.alert('Success', `Report created with ID: ${reportId}`);
    } catch (error) {
      Alert.alert('Error', `Failed to create report: ${error.message}`);
    }
  };

  // Example: Update report status
  const handleUpdateReportStatus = async (reportId: string, newStatus: Report['status']) => {
    try {
      await updateReport(reportId, { status: newStatus });
      Alert.alert('Success', `Report status updated to ${newStatus}`);
    } catch (error) {
      Alert.alert('Error', `Failed to update report: ${error.message}`);
    }
  };

  // Example: Delete report
  const handleDeleteReport = async (reportId: string) => {
    Alert.alert(
      'Confirm Delete',
      'Are you sure you want to delete this report?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteReport(reportId);
              Alert.alert('Success', 'Report deleted successfully');
            } catch (error) {
              Alert.alert('Error', `Failed to delete report: ${error.message}`);
            }
          }
        }
      ]
    );
  };

  // Example: Demonstrate image compression
  const handleDemoImageCompression = async () => {
    try {
      // Simulate image compression stats
      const mockStats = {
        totalOriginalSize: 5242880, // 5MB
        totalCompressedSize: 1048576, // 1MB
        totalSavings: 4194304, // 4MB
        averageCompressionRatio: 0.2,
        totalImages: 3
      };

      const statsText = `
Compression Demo:
• Original Size: ${ImageCompressionService.formatFileSize(mockStats.totalOriginalSize)}
• Compressed Size: ${ImageCompressionService.formatFileSize(mockStats.totalCompressedSize)}
• Space Saved: ${ImageCompressionService.formatFileSize(mockStats.totalSavings)}
• Compression Ratio: ${(mockStats.averageCompressionRatio * 100).toFixed(1)}%
• Images Processed: ${mockStats.totalImages}
      `;

      setCompressionStats(statsText);
      Alert.alert('Compression Demo', statsText);
    } catch (error) {
      Alert.alert('Error', `Compression demo failed: ${error.message}`);
    }
  };

  // Render individual report item
  const renderReportItem = ({ item }: { item: Report }) => (
    <Card style={styles.reportCard}>
      <View style={styles.reportHeader}>
        <View style={styles.reportTitleContainer}>
          <Text style={styles.reportTitle}>{item.title}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>
        <View style={styles.reportMeta}>
          <Text style={styles.reportCategory}>{item.category}</Text>
          <Text style={styles.reportDate}>
            {item.createdAt.toLocaleDateString()}
          </Text>
        </View>
      </View>

      <Text style={styles.reportDescription} numberOfLines={2}>
        {item.description}
      </Text>

      {item.images.length > 0 && (
        <View style={styles.imagesContainer}>
          <Text style={styles.imagesLabel}>Images ({item.images.length}):</Text>
          <FlatList
            horizontal
            data={item.images.slice(0, 3)} // Show max 3 images
            renderItem={({ item: image }) => (
              <Image source={{ uri: image.url }} style={styles.thumbnailImage} />
            )}
            showsHorizontalScrollIndicator={false}
          />
        </View>
      )}

      <View style={styles.reportActions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.updateButton]}
          onPress={() => handleUpdateReportStatus(item.id!, 'in_progress')}
        >
          <MaterialCommunityIcons name="pencil" size={16} color="white" />
          <Text style={styles.actionButtonText}>Update</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDeleteReport(item.id!)}
        >
          <MaterialCommunityIcons name="delete" size={16} color="white" />
          <Text style={styles.actionButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );

  // Get status color
  const getStatusColor = (status: Report['status']) => {
    switch (status) {
      case 'pending': return '#FFA500';
      case 'in_progress': return '#007AFF';
      case 'resolved': return '#28A745';
      case 'rejected': return '#DC3545';
      default: return '#6C757D';
    }
  };

  // Category filter buttons
  const categories = ['all', 'pothole', 'waste', 'streetlight', 'water', 'graffiti'];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Firebase Reports Demo</Text>
        <TouchableOpacity onPress={() => loadStats()}>
          <MaterialCommunityIcons name="chart-bar" size={24} color={theme.colors.primary.green} />
        </TouchableOpacity>
      </View>

      {/* Statistics */}
      {stats && (
        <Card style={styles.statsCard}>
          <Text style={styles.statsTitle}>Report Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.total}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.pending}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.resolved}</Text>
              <Text style={styles.statLabel}>Resolved</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.inProgress}</Text>
              <Text style={styles.statLabel}>In Progress</Text>
            </View>
          </View>
        </Card>
      )}

      {/* Action Buttons */}
      <View style={styles.actionButtonsContainer}>
        <Button
          title="Create Sample Report"
          onPress={handleCreateSampleReport}
          icon="plus"
          size="sm"
          style={styles.demoButton}
        />
        <Button
          title="Demo Compression"
          onPress={handleDemoImageCompression}
          icon="compress"
          variant="secondary"
          size="sm"
          style={styles.demoButton}
        />
      </View>

      {/* Category Filters */}
      <View style={styles.filtersContainer}>
        <Text style={styles.filtersLabel}>Filter by Category:</Text>
        <FlatList
          horizontal
          data={categories}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterButton,
                selectedCategory === item && styles.filterButtonActive
              ]}
              onPress={() => setSelectedCategory(item)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  selectedCategory === item && styles.filterButtonTextActive
                ]}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </Text>
            </TouchableOpacity>
          )}
          showsHorizontalScrollIndicator={false}
        />
      </View>

      {/* Reports List */}
      {error ? (
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={48} color="#DC3545" />
          <Text style={styles.errorText}>Error: {error}</Text>
          <Button title="Retry" onPress={refresh} variant="outline" />
        </View>
      ) : (
        <FlatList
          data={reports}
          renderItem={renderReportItem}
          keyExtractor={(item) => item.id!}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={refresh} />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.1}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="file-document-outline" size={64} color="#6C757D" />
              <Text style={styles.emptyText}>No reports found</Text>
              <Text style={styles.emptySubtext}>Create your first report to get started</Text>
            </View>
          }
          ListFooterComponent={
            hasMore && !loading ? (
              <View style={styles.loadMoreContainer}>
                <Button title="Load More" onPress={loadMore} variant="outline" size="sm" />
              </View>
            ) : null
          }
        />
      )}

      {/* Compression Stats Display */}
      {compressionStats ? (
        <View style={styles.compressionStatsContainer}>
          <Text style={styles.compressionStatsText}>{compressionStats}</Text>
        </View>
      ) : null}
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
    borderBottomColor: theme.colors.neutral[200],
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
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '700',
    color: theme.colors.primary.green,
  },
  statLabel: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.xs,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  demoButton: {
    flex: 1,
  },
  filtersContainer: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  filtersLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500',
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  filterButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  filterButtonText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.primary,
  },
  filterButtonTextActive: {
    color: 'white',
    fontWeight: '600',
  },
  reportCard: {
    margin: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  reportHeader: {
    marginBottom: theme.spacing.sm,
  },
  reportTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.xs,
  },
  reportTitle: {
    flex: 1,
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  statusText: {
    fontSize: theme.typography.fontSize.xs,
    fontWeight: '600',
    color: 'white',
    textTransform: 'uppercase',
  },
  reportMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reportCategory: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.primary.green,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  reportDate: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.tertiary,
  },
  reportDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  imagesContainer: {
    marginBottom: theme.spacing.md,
  },
  imagesLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500',
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  thumbnailImage: {
    width: 60,
    height: 60,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.neutral[200],
  },
  reportActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    gap: theme.spacing.xs,
  },
  updateButton: {
    backgroundColor: '#007AFF',
  },
  deleteButton: {
    backgroundColor: '#DC3545',
  },
  actionButtonText: {
    color: 'white',
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorText: {
    fontSize: theme.typography.fontSize.lg,
    color: '#DC3545',
    textAlign: 'center',
    marginVertical: theme.spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    minHeight: 300,
  },
  emptyText: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.tertiary,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  loadMoreContainer: {
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  compressionStatsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
  },
  compressionStatsText: {
    color: 'white',
    fontSize: theme.typography.fontSize.sm,
    fontFamily: 'monospace',
  },
});

export default FirebaseReportsExample;
