import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { theme } from '../../design/theme';
import { t } from '../../services/multilingual';

interface ReportStatus {
  id: string;
  status: 'submitted' | 'acknowledged' | 'in_progress' | 'resolved' | 'rejected';
  timestamp: string;
  notes?: string;
  assignedTo?: string;
}

interface TrackedReport {
  id: string;
  title: string;
  category: string;
  submittedAt: string;
  currentStatus: ReportStatus;
  statusHistory: ReportStatus[];
  estimatedResolution?: string;
  priority: 'low' | 'medium' | 'high';
}

interface ReportTrackingProps {
  userId: string;
}

export const ReportTracking: React.FC<ReportTrackingProps> = ({ userId }) => {
  const [reports, setReports] = useState<TrackedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadReports();
  }, [userId]);

  const loadReports = async () => {
    try {
      setLoading(true);
      // Fetch user's reports with tracking info
      const response = await fetch(`/api/reports/user/${userId}/tracking`);
      const data = await response.json();
      setReports(data);
    } catch (error) {
      console.error('Error loading reports:', error);
      Alert.alert(t('message.error'), 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadReports();
    setRefreshing(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'submitted': return 'clock-outline';
      case 'acknowledged': return 'eye-check-outline';
      case 'in_progress': return 'cog-outline';
      case 'resolved': return 'check-circle-outline';
      case 'rejected': return 'close-circle-outline';
      default: return 'help-circle-outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'submitted': return theme.colors.neutral[500];
      case 'acknowledged': return theme.colors.primary.saffron;
      case 'in_progress': return theme.colors.semantic.info;
      case 'resolved': return theme.colors.semantic.success;
      case 'rejected': return theme.colors.semantic.error;
      default: return theme.colors.neutral[400];
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return theme.colors.severity.high;
      case 'medium': return theme.colors.severity.medium;
      case 'low': return theme.colors.severity.low;
      default: return theme.colors.neutral[400];
    }
  };

  const renderProgressBar = (report: TrackedReport) => {
    const statuses = ['submitted', 'acknowledged', 'in_progress', 'resolved'];
    const currentIndex = statuses.indexOf(report.currentStatus.status);
    const progress = ((currentIndex + 1) / statuses.length) * 100;

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.progressText}>{Math.round(progress)}% Complete</Text>
      </View>
    );
  };

  const renderReportItem = ({ item }: { item: TrackedReport }) => (
    <Card style={styles.reportCard}>
      <View style={styles.reportHeader}>
        <View style={styles.reportTitleContainer}>
          <Text style={styles.reportTitle}>{item.title}</Text>
          <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(item.priority) }]}>
            <Text style={styles.priorityText}>{item.priority.toUpperCase()}</Text>
          </View>
        </View>
        <Text style={styles.reportId}>#{item.id.slice(-8)}</Text>
      </View>

      <View style={styles.statusContainer}>
        <MaterialCommunityIcons
          name={getStatusIcon(item.currentStatus.status)}
          size={24}
          color={getStatusColor(item.currentStatus.status)}
        />
        <View style={styles.statusTextContainer}>
          <Text style={styles.statusText}>
            {t(`status.${item.currentStatus.status}`, item.currentStatus.status)}
          </Text>
          <Text style={styles.statusTimestamp}>
            {new Date(item.currentStatus.timestamp).toLocaleDateString()}
          </Text>
        </View>
      </View>

      {renderProgressBar(item)}

      {item.currentStatus.notes && (
        <View style={styles.notesContainer}>
          <Text style={styles.notesLabel}>Latest Update:</Text>
          <Text style={styles.notesText}>{item.currentStatus.notes}</Text>
        </View>
      )}

      {item.estimatedResolution && (
        <View style={styles.estimationContainer}>
          <MaterialCommunityIcons name="calendar-clock" size={16} color={theme.colors.text.secondary} />
          <Text style={styles.estimationText}>
            Est. Resolution: {new Date(item.estimatedResolution).toLocaleDateString()}
          </Text>
        </View>
      )}

      <View style={styles.actionContainer}>
        <Button
          title="View Details"
          variant="outline"
          size="sm"
          onPress={() => {/* Navigate to detail */}}
        />
        <Button
          title="Contact Support"
          variant="ghost"
          size="sm"
          icon="message-outline"
          onPress={() => {/* Open support chat */}}
        />
      </View>
    </Card>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={reports}
        renderItem={renderReportItem}
        keyExtractor={item => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="clipboard-list-outline" size={64} color={theme.colors.neutral[400]} />
            <Text style={styles.emptyTitle}>No Reports Yet</Text>
            <Text style={styles.emptySubtitle}>Your submitted reports will appear here</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  listContainer: {
    padding: theme.spacing.md,
  },
  reportCard: {
    marginBottom: theme.spacing.md,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  reportTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
  },
  reportTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text.primary,
    flex: 1,
  },
  priorityBadge: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    marginLeft: theme.spacing.sm,
  },
  priorityText: {
    fontSize: theme.typography.fontSize.xs,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.text.inverse,
  },
  reportId: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    fontFamily: 'monospace',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  statusTextContainer: {
    marginLeft: theme.spacing.sm,
  },
  statusText: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.text.primary,
  },
  statusTimestamp: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  progressContainer: {
    marginBottom: theme.spacing.md,
  },
  progressTrack: {
    height: 6,
    backgroundColor: theme.colors.neutral[200],
    borderRadius: theme.borderRadius.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.primary.green,
    borderRadius: theme.borderRadius.sm,
  },
  progressText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  notesContainer: {
    backgroundColor: theme.colors.background.tertiary,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
  },
  notesLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  notesText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    lineHeight: theme.typography.lineHeight.relaxed,
  },
  estimationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  estimationText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing['3xl'],
  },
  emptyTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.text.primary,
    marginTop: theme.spacing.md,
  },
  emptySubtitle: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
});
