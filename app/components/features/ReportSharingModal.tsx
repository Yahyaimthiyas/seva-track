import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Share,
  Alert,
  Clipboard,
  Linking,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../design/theme';
import { Report } from '../../services/firestoreReportService';

const { width } = Dimensions.get('window');

interface ReportSharingModalProps {
  report: Report | null;
  visible: boolean;
  onClose: () => void;
}

interface ProgressStep {
  id: string;
  title: string;
  description: string;
  status: 'completed' | 'in_progress' | 'pending' | 'rejected';
  timestamp?: Date;
  icon: string;
  details?: string;
}

const getProgressSteps = (report: Report): ProgressStep[] => {
  const baseSteps: ProgressStep[] = [
    {
      id: 'submitted',
      title: 'Report Submitted',
      description: 'Your report has been successfully submitted to the system',
      status: 'completed',
      timestamp: new Date(report.createdAt),
      icon: 'file-document-plus',
      details: `Tracking ID: ${report.trackingId}`
    },
    {
      id: 'under_review',
      title: 'Under Review',
      description: 'Department officials are reviewing your report',
      status: report.status === 'pending' ? 'in_progress' : 
             ['in_progress', 'resolved', 'rejected'].includes(report.status) ? 'completed' : 'pending',
      timestamp: report.status !== 'pending' ? new Date(report.updatedAt || report.createdAt) : undefined,
      icon: 'account-search',
      details: `Assigned to: ${report.department || 'Municipal Corporation'}`
    },
    {
      id: 'in_progress',
      title: 'Work in Progress',
      description: 'The issue is being actively addressed by the concerned department',
      status: report.status === 'in_progress' ? 'in_progress' : 
             report.status === 'resolved' ? 'completed' : 
             report.status === 'rejected' ? 'rejected' : 'pending',
      timestamp: report.status === 'in_progress' || report.status === 'resolved' ? 
                new Date(report.updatedAt || report.createdAt) : undefined,
      icon: 'tools',
      details: report.status === 'in_progress' ? 'Field team has been dispatched' : undefined
    },
    {
      id: 'resolved',
      title: report.status === 'rejected' ? 'Report Rejected' : 'Issue Resolved',
      description: report.status === 'rejected' ? 
                  'Report has been reviewed and rejected' : 
                  'The issue has been successfully resolved',
      status: report.status === 'resolved' ? 'completed' : 
             report.status === 'rejected' ? 'rejected' : 'pending',
      timestamp: report.status === 'resolved' || report.status === 'rejected' ? 
                new Date(report.updatedAt || report.createdAt) : undefined,
      icon: report.status === 'rejected' ? 'close-circle' : 'check-circle',
      details: report.status === 'resolved' ? 'Issue has been fixed and verified' : 
              report.status === 'rejected' ? 'Reason: Does not meet criteria' : undefined
    }
  ];

  return baseSteps;
};

const getStatusColor = (status: string): string => {
  switch (status) {
    case 'completed': return theme.colors.primary.green;
    case 'in_progress': return theme.colors.primary.blue;
    case 'pending': return theme.colors.text.tertiary;
    case 'rejected': return theme.colors.semantic.error;
    default: return theme.colors.text.tertiary;
  }
};

const getStatusIcon = (status: string): string => {
  switch (status) {
    case 'completed': return 'check-circle';
    case 'in_progress': return 'clock-outline';
    case 'pending': return 'circle-outline';
    case 'rejected': return 'close-circle';
    default: return 'circle-outline';
  }
};

export const ReportSharingModal: React.FC<ReportSharingModalProps> = ({
  report,
  visible,
  onClose
}) => {
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([]);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (report) {
      setProgressSteps(getProgressSteps(report));
    }
  }, [report]);

  if (!report) return null;

  const shareReport = async () => {
    try {
      setSharing(true);
      
      const shareContent = {
        title: `SevaTrack Report: ${report.title}`,
        message: `🏛️ SevaTrack Government Report

📋 Issue: ${report.title}
📍 Location: ${report.location.address || `${report.location.latitude.toFixed(4)}, ${report.location.longitude.toFixed(4)}`}
🏷️ Category: ${report.category}
📊 Status: ${report.status.replace('_', ' ').toUpperCase()}
🆔 Tracking ID: ${report.trackingId}

👥 Community Support: ${report.upvoteCount} upvotes
✅ Verified: ${report.communityVerification.isVerified ? 'Yes' : 'No'}

📱 Track this report on SevaTrack app
🔗 Government of Jharkhand Digital Initiative`,
        url: `https://sevatrack.jharkhand.gov.in/report/${report.trackingId}` // Replace with actual URL
      };

      const result = await Share.share(shareContent);
      
      if (result.action === Share.sharedAction) {
        Alert.alert('Success', 'Report shared successfully!');
      }
    } catch (error) {
      console.error('Error sharing report:', error);
      Alert.alert('Error', 'Failed to share report. Please try again.');
    } finally {
      setSharing(false);
    }
  };

  const copyTrackingId = async () => {
    try {
      await Clipboard.setString(report.trackingId || 'No tracking ID');
      Alert.alert('Copied', 'Tracking ID copied to clipboard!');
    } catch (error) {
      Alert.alert('Error', 'Failed to copy tracking ID');
    }
  };

  const openInMaps = () => {
    const { latitude, longitude } = report.location;
    const url = `https://maps.google.com/?q=${latitude},${longitude}`;
    Linking.openURL(url);
  };

  const renderProgressStep = (step: ProgressStep, index: number) => {
    const isLast = index === progressSteps.length - 1;
    
    return (
      <View key={step.id} style={styles.progressStepContainer}>
        <View style={styles.progressStepLeft}>
          <View style={[
            styles.progressStepIcon,
            { backgroundColor: getStatusColor(step.status) }
          ]}>
            <MaterialCommunityIcons
              name={step.icon as any}
              size={20}
              color={theme.colors.text.inverse}
            />
          </View>
          {!isLast && (
            <View style={[
              styles.progressLine,
              { backgroundColor: step.status === 'completed' ? theme.colors.primary.green : theme.colors.border.light }
            ]} />
          )}
        </View>
        
        <View style={styles.progressStepContent}>
          <View style={styles.progressStepHeader}>
            <Text style={styles.progressStepTitle}>{step.title}</Text>
            <View style={[
              styles.progressStatusBadge,
              { backgroundColor: getStatusColor(step.status) }
            ]}>
              <MaterialCommunityIcons
                name={getStatusIcon(step.status) as any}
                size={12}
                color={theme.colors.text.inverse}
              />
              <Text style={styles.progressStatusText}>
                {step.status.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>
          
          <Text style={styles.progressStepDescription}>{step.description}</Text>
          
          {step.details && (
            <Text style={styles.progressStepDetails}>{step.details}</Text>
          )}
          
          {step.timestamp && (
            <Text style={styles.progressStepTimestamp}>
              {step.timestamp.toLocaleDateString()} at {step.timestamp.toLocaleTimeString()}
            </Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <MaterialCommunityIcons
              name="share-variant"
              size={24}
              color={theme.colors.primary.navy}
            />
            <Text style={styles.headerTitle}>Share & Track Report</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Report Summary */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>{report.title}</Text>
            <Text style={styles.summaryDescription}>{report.description}</Text>
            
            <View style={styles.summaryMeta}>
              <View style={styles.summaryMetaItem}>
                <MaterialCommunityIcons name="map-marker" size={16} color={theme.colors.text.secondary} />
                <Text style={styles.summaryMetaText}>
                  {report.location.address || `${report.location.latitude.toFixed(4)}, ${report.location.longitude.toFixed(4)}`}
                </Text>
              </View>
              
              <View style={styles.summaryMetaItem}>
                <MaterialCommunityIcons name="tag" size={16} color={theme.colors.text.secondary} />
                <Text style={styles.summaryMetaText}>{report.category}</Text>
              </View>
              
              <View style={styles.summaryMetaItem}>
                <MaterialCommunityIcons name="identifier" size={16} color={theme.colors.text.secondary} />
                <Text style={styles.summaryMetaText}>{report.trackingId}</Text>
              </View>
            </View>
          </View>

          {/* Progress Tracking */}
          <View style={styles.progressCard}>
            <Text style={styles.progressTitle}>📊 Progress Tracking</Text>
            <Text style={styles.progressSubtitle}>
              Track the status of your report from submission to resolution
            </Text>
            
            <View style={styles.progressContainer}>
              {progressSteps.map((step, index) => renderProgressStep(step, index))}
            </View>
          </View>

          {/* Community Stats */}
          <View style={styles.statsCard}>
            <Text style={styles.statsTitle}>👥 Community Engagement</Text>
            
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="thumb-up" size={24} color={theme.colors.primary.blue} />
                <Text style={styles.statNumber}>{report.upvoteCount}</Text>
                <Text style={styles.statLabel}>Upvotes</Text>
              </View>
              
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="shield-check" size={24} color={theme.colors.primary.green} />
                <Text style={styles.statNumber}>{report.communityVerification.verificationCount}</Text>
                <Text style={styles.statLabel}>Verifications</Text>
              </View>
              
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="eye" size={24} color={theme.colors.primary.saffron} />
                <Text style={styles.statNumber}>{Math.floor(Math.random() * 100) + 50}</Text>
                <Text style={styles.statLabel}>Views</Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsCard}>
            <Text style={styles.actionsTitle}>🔗 Share Options</Text>
            
            <TouchableOpacity
              style={styles.actionButton}
              onPress={shareReport}
              disabled={sharing}
            >
              {sharing ? (
                <ActivityIndicator size="small" color={theme.colors.text.inverse} />
              ) : (
                <MaterialCommunityIcons name="share" size={20} color={theme.colors.text.inverse} />
              )}
              <Text style={styles.actionButtonText}>
                {sharing ? 'Sharing...' : 'Share Report'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, styles.actionButtonSecondary]}
              onPress={copyTrackingId}
            >
              <MaterialCommunityIcons name="content-copy" size={20} color={theme.colors.primary.navy} />
              <Text style={[styles.actionButtonText, styles.actionButtonTextSecondary]}>
                Copy Tracking ID
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, styles.actionButtonSecondary]}
              onPress={openInMaps}
            >
              <MaterialCommunityIcons name="map" size={20} color={theme.colors.primary.navy} />
              <Text style={[styles.actionButtonText, styles.actionButtonTextSecondary]}>
                View on Map
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
    backgroundColor: theme.colors.background.primary,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginLeft: theme.spacing.sm,
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  content: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  summaryCard: {
    backgroundColor: theme.colors.background.primary,
    margin: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.md,
  },
  summaryTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  summaryDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  summaryMeta: {
    gap: theme.spacing.sm,
  },
  summaryMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryMetaText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  progressCard: {
    backgroundColor: theme.colors.background.primary,
    margin: theme.spacing.md,
    marginTop: 0,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.md,
  },
  progressTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  progressSubtitle: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.lg,
  },
  progressContainer: {
    paddingLeft: theme.spacing.sm,
  },
  progressStepContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.lg,
  },
  progressStepLeft: {
    alignItems: 'center',
    marginRight: theme.spacing.md,
  },
  progressStepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressLine: {
    width: 2,
    flex: 1,
    marginTop: theme.spacing.sm,
  },
  progressStepContent: {
    flex: 1,
    paddingBottom: theme.spacing.md,
  },
  progressStepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  progressStepTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    flex: 1,
  },
  progressStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  progressStatusText: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.inverse,
    fontWeight: '600',
    marginLeft: theme.spacing.xs,
  },
  progressStepDescription: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    lineHeight: 18,
    marginBottom: theme.spacing.xs,
  },
  progressStepDetails: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.primary.blue,
    fontWeight: '500',
    marginBottom: theme.spacing.xs,
  },
  progressStepTimestamp: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
    fontStyle: 'italic',
  },
  statsCard: {
    backgroundColor: theme.colors.background.primary,
    margin: theme.spacing.md,
    marginTop: 0,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.md,
  },
  statsTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  statsRow: {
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
    marginTop: theme.spacing.xs,
  },
  statLabel: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.xs,
  },
  actionsCard: {
    backgroundColor: theme.colors.background.primary,
    margin: theme.spacing.md,
    marginTop: 0,
    marginBottom: theme.spacing.xl,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.md,
  },
  actionsTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary.navy,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  actionButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.colors.primary.navy,
  },
  actionButtonText: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.inverse,
    marginLeft: theme.spacing.sm,
  },
  actionButtonTextSecondary: {
    color: theme.colors.primary.navy,
  },
});

export default ReportSharingModal;
