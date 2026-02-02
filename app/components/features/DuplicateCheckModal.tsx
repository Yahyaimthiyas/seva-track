import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';
import { DuplicateCheckResult, ReportData } from '../../services/geoFencingService';

interface DuplicateCheckModalProps {
  visible: boolean;
  duplicateResult: DuplicateCheckResult;
  onContinueAnyway: () => void;
  onCancel: () => void;
  onMergeWithExisting: (reportId: string) => void;
}

export const DuplicateCheckModal: React.FC<DuplicateCheckModalProps> = ({
  visible,
  duplicateResult,
  onContinueAnyway,
  onCancel,
  onMergeWithExisting,
}) => {
  const formatDistance = (distance?: number): string => {
    if (!distance) return '';
    if (distance < 1000) {
      return `${Math.round(distance)}m away`;
    }
    return `${(distance / 1000).toFixed(1)}km away`;
  };

  const formatTimeAgo = (createdAt: any): string => {
    const now = new Date();
    const created = createdAt?.toDate ? createdAt.toDate() : new Date(createdAt);
    const diffMs = now.getTime() - created.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Less than 1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays === 1) return '1 day ago';
    return `${diffDays} days ago`;
  };

  const getStatusColor = (status: string): string => {
    switch (status.toLowerCase()) {
      case 'submitted': return theme.colors.semantic.warning;
      case 'in progress': return theme.colors.semantic.info;
      case 'resolved': return theme.colors.semantic.success;
      default: return theme.colors.neutral[500];
    }
  };

  const renderExistingReport = (report: ReportData, index: number) => (
    <Card key={report.id || index} style={styles.reportCard}>
      <View style={styles.reportHeader}>
        <View style={styles.reportInfo}>
          <Text style={styles.reportCategory}>{report.category}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(report.status) }]}>
            <Text style={styles.statusText}>{report.status}</Text>
          </View>
        </View>
        <Text style={styles.timeAgo}>{formatTimeAgo(report.createdAt)}</Text>
      </View>
      
      <Text style={styles.reportDescription} numberOfLines={3}>
        {report.description}
      </Text>
      
      <View style={styles.reportFooter}>
        <View style={styles.locationInfo}>
          <MaterialCommunityIcons 
            name="map-marker" 
            size={16} 
            color={theme.colors.text.secondary} 
          />
          <Text style={styles.distanceText}>
            {formatDistance(duplicateResult.distance)}
          </Text>
        </View>
        
        <TouchableOpacity
          style={styles.mergeButton}
          onPress={() => {
            Alert.alert(
              'Merge Reports',
              'This will add your information to the existing report. Continue?',
              [
                { text: 'Cancel', style: 'cancel' },
                { 
                  text: 'Merge', 
                  onPress: () => onMergeWithExisting(report.id || '') 
                }
              ]
            );
          }}
        >
          <MaterialCommunityIcons name="merge" size={16} color={theme.colors.primary.green} />
          <Text style={styles.mergeButtonText}>Merge</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <MaterialCommunityIcons 
              name="alert-circle" 
              size={24} 
              color={theme.colors.semantic.warning} 
            />
            <Text style={styles.headerTitle}>Similar Reports Found</Text>
          </View>
          <TouchableOpacity onPress={onCancel} style={styles.closeButton}>
            <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.secondary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.warningCard}>
            <View style={styles.warningContent}>
              <MaterialCommunityIcons 
                name="information" 
                size={20} 
                color={theme.colors.semantic.info} 
              />
              <Text style={styles.warningText}>
                {duplicateResult.mergeRecommendation || 
                 'We found similar reports in your area. Consider merging with an existing report to avoid duplication.'}
              </Text>
            </View>
          </Card>

          <Text style={styles.sectionTitle}>
            Existing Reports ({duplicateResult.existingReports.length})
          </Text>

          {duplicateResult.existingReports.map((report, index) => 
            renderExistingReport(report, index)
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title="Submit Anyway"
            onPress={onContinueAnyway}
            variant="outline"
            style={styles.footerButton}
            icon="send"
          />
          <Button
            title="Cancel"
            onPress={onCancel}
            variant="primary"
            style={styles.footerButton}
            icon="close"
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.neutral[200],
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginLeft: theme.spacing.sm,
  },
  closeButton: {
    padding: theme.spacing.xs,
  },
  content: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  warningCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.semantic.info + '10',
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.semantic.info,
  },
  warningContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  warningText: {
    flex: 1,
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    marginLeft: theme.spacing.sm,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  reportCard: {
    marginBottom: theme.spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.semantic.warning,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  reportInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reportCategory: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    textTransform: 'capitalize',
    marginRight: theme.spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.full,
  },
  statusText: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500',
    color: theme.colors.text.inverse,
  },
  timeAgo: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  reportDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  reportFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  mergeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.primary.green + '20',
    borderRadius: theme.borderRadius.md,
  },
  mergeButtonText: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500',
    color: theme.colors.primary.green,
    marginLeft: theme.spacing.xs,
  },
  footer: {
    flexDirection: 'row',
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.neutral[200],
    gap: theme.spacing.md,
  },
  footerButton: {
    flex: 1,
  },
});
