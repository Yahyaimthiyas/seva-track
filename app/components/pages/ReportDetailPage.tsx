import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
  Share,
  Linking,
  Dimensions,
  Modal
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFirestoreReport } from '../../hooks/useFirestoreReports';
import { Report, ReportImage } from '../../services/firestoreReportService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';
import { auth } from '../../config/firebase';

const { width, height } = Dimensions.get('window');

interface ReportDetailPageProps {
  reportId: string;
  onBack?: () => void;
}

/**
 * Detailed Report View Page
 * Shows complete report information with images
 */
export const ReportDetailPage: React.FC<ReportDetailPageProps> = ({
  reportId,
  onBack
}) => {
  const router = useRouter();
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [showImageModal, setShowImageModal] = useState(false);

  const { report, loading, error, updateReport } = useFirestoreReport(reportId);

  /**
   * Handle back navigation
   */
  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  }, [onBack, router]);

  /**
   * Handle status update
   */
  const handleStatusUpdate = useCallback((newStatus: string) => {
    if (!report) return;

    Alert.alert(
      'Update Status',
      `Change status to ${newStatus.replace('_', ' ')}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update',
          onPress: async () => {
            try {
              await updateReport({ status: newStatus });
              Alert.alert('Success', 'Report status updated successfully');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to update status');
            }
          }
        }
      ]
    );
  }, [report, updateReport]);

  /**
   * Handle share report
   */
  const handleShareReport = useCallback(async () => {
    if (!report) return;

    try {
      const shareContent = `
Report: ${report.title}
Category: ${report.category}
Status: ${report.status}
Severity: ${report.severity}
Description: ${report.description}
Location: ${report.location.address || `${report.location.latitude}, ${report.location.longitude}`}
Submitted: ${report.createdAt.toLocaleDateString()}
      `.trim();

      await Share.share({
        message: shareContent,
        title: `Report: ${report.title}`
      });
    } catch (error) {
      console.error('Share failed:', error);
    }
  }, [report]);

  /**
   * Handle open location in maps
   */
  const handleOpenLocation = useCallback(() => {
    if (!report) return;

    const { latitude, longitude } = report.location;
    const url = `https://maps.google.com/?q=${latitude},${longitude}`;
    
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open maps application');
    });
  }, [report]);

  /**
   * Handle image press
   */
  const handleImagePress = useCallback((index: number) => {
    setSelectedImageIndex(index);
    setShowImageModal(true);
  }, []);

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
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  /**
   * Render image gallery
   */
  const renderImageGallery = () => {
    if (!report?.images.length) return null;

    return (
      <Card style={styles.imageCard}>
        <Text style={styles.sectionTitle}>Images ({report.images.length})</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScroll}>
          {report.images.map((image, index) => (
            <TouchableOpacity
              key={image.id}
              style={styles.imageContainer}
              onPress={() => handleImagePress(index)}
            >
              <Image
                source={{ uri: image.base64 }}
                style={styles.thumbnailImage}
                resizeMode="cover"
              />
              {image.isMain && (
                <View style={styles.mainImageBadge}>
                  <Text style={styles.mainImageText}>MAIN</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </Card>
    );
  };

  /**
   * Render status actions
   */
  const renderStatusActions = () => {
    if (!report) return null;

    const isOwner = report.userId === auth.currentUser?.uid;
    const canUpdateStatus = isOwner || auth.currentUser?.email?.includes('admin'); // Add admin check

    if (!canUpdateStatus) return null;

    const statusOptions = [
      { key: 'pending', label: 'Pending', icon: 'clock-outline' },
      { key: 'in_progress', label: 'In Progress', icon: 'progress-clock' },
      { key: 'resolved', label: 'Resolved', icon: 'check-circle' },
      { key: 'rejected', label: 'Rejected', icon: 'close-circle' }
    ];

    return (
      <Card style={styles.actionsCard}>
        <Text style={styles.sectionTitle}>Update Status</Text>
        <View style={styles.statusActions}>
          {statusOptions.map(option => (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.statusButton,
                report.status === option.key && styles.statusButtonActive
              ]}
              onPress={() => handleStatusUpdate(option.key)}
              disabled={report.status === option.key}
            >
              <MaterialCommunityIcons
                name={option.icon as any}
                size={20}
                color={report.status === option.key ? theme.colors.text.inverse : theme.colors.text.secondary}
              />
              <Text style={[
                styles.statusButtonText,
                report.status === option.key && styles.statusButtonTextActive
              ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>
    );
  };

  /**
   * Render image modal
   */
  const renderImageModal = () => {
    if (!showImageModal || selectedImageIndex === null || !report) return null;

    const currentImage = report.images[selectedImageIndex];

    return (
      <Modal
        visible={showImageModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalBackground}
            onPress={() => setShowImageModal(false)}
          />
          
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Image {selectedImageIndex + 1} of {report.images.length}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowImageModal(false)}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
              </TouchableOpacity>
            </View>
            
            <ScrollView
              style={styles.modalImageContainer}
              maximumZoomScale={3}
              minimumZoomScale={1}
            >
              <Image
                source={{ uri: currentImage.base64 }}
                style={styles.modalImage}
                resizeMode="contain"
              />
            </ScrollView>
            
            <View style={styles.modalFooter}>
              <Text style={styles.imageInfo}>
                {currentImage.width}x{currentImage.height} • {Math.round(currentImage.size / 1024)}KB
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading report...</Text>
      </View>
    );
  }

  if (error || !report) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={theme.colors.semantic.error} />
        <Text style={styles.errorTitle}>Report Not Found</Text>
        <Text style={styles.errorSubtitle}>{error || 'The requested report could not be loaded.'}</Text>
        <Button title="Go Back" onPress={handleBack} style={styles.backButton} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {report.title}
        </Text>
        <TouchableOpacity style={styles.shareButton} onPress={handleShareReport}>
          <MaterialCommunityIcons name="share" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Main Info Card */}
        <Card style={styles.mainCard}>
          <Text style={styles.reportTitle}>{report.title}</Text>
          
          <View style={styles.badgeContainer}>
            <View style={[styles.categoryBadge, { backgroundColor: theme.colors.primary.blue }]}>
              <Text style={styles.badgeText}>{report.category.toUpperCase()}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(report.status) }]}>
              <Text style={styles.badgeText}>{report.status.replace('_', ' ').toUpperCase()}</Text>
            </View>
            <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(report.severity) }]}>
              <Text style={styles.badgeText}>{report.severity.toUpperCase()}</Text>
            </View>
          </View>

          <Text style={styles.description}>{report.description}</Text>
        </Card>

        {/* Image Gallery */}
        {renderImageGallery()}

        {/* Location Card */}
        <Card style={styles.locationCard}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity style={styles.locationContainer} onPress={handleOpenLocation}>
            <MaterialCommunityIcons name="map-marker" size={24} color={theme.colors.primary.green} />
            <View style={styles.locationInfo}>
              <Text style={styles.locationAddress}>
                {report.location.address || 'No address available'}
              </Text>
              <Text style={styles.locationCoords}>
                {report.location.latitude.toFixed(6)}, {report.location.longitude.toFixed(6)}
              </Text>
            </View>
            <MaterialCommunityIcons name="open-in-new" size={20} color={theme.colors.text.secondary} />
          </TouchableOpacity>
        </Card>

        {/* Details Card */}
        <Card style={styles.detailsCard}>
          <Text style={styles.sectionTitle}>Report Details</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Submitted By:</Text>
            <Text style={styles.detailValue}>{report.userEmail || 'Anonymous'}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Created:</Text>
            <Text style={styles.detailValue}>{formatDate(report.createdAt)}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Last Updated:</Text>
            <Text style={styles.detailValue}>{formatDate(report.updatedAt)}</Text>
          </View>
          
          {report.resolvedAt && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Resolved:</Text>
              <Text style={styles.detailValue}>{formatDate(report.resolvedAt)}</Text>
            </View>
          )}
          
          {report.tags && report.tags.length > 0 && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Tags:</Text>
              <Text style={styles.detailValue}>{report.tags.join(', ')}</Text>
            </View>
          )}
        </Card>

        {/* Status Actions */}
        {renderStatusActions()}
      </ScrollView>

      {/* Image Modal */}
      {renderImageModal()}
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
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  backButton: {
    padding: theme.spacing.sm,
    marginRight: theme.spacing.sm,
  },
  headerTitle: {
    flex: 1,
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  shareButton: {
    padding: theme.spacing.sm,
    marginLeft: theme.spacing.sm,
  },
  content: {
    flex: 1,
  },
  mainCard: {
    margin: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  reportTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  badgeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: theme.spacing.md,
  },
  categoryBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  severityBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    marginBottom: theme.spacing.xs,
  },
  badgeText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: '600',
  },
  description: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 22,
  },
  imageCard: {
    margin: theme.spacing.md,
    marginTop: 0,
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  imageScroll: {
    marginHorizontal: -theme.spacing.sm,
  },
  imageContainer: {
    position: 'relative',
    marginHorizontal: theme.spacing.sm,
  },
  thumbnailImage: {
    width: 120,
    height: 120,
    borderRadius: theme.borderRadius.md,
  },
  mainImageBadge: {
    position: 'absolute',
    top: theme.spacing.xs,
    left: theme.spacing.xs,
    backgroundColor: theme.colors.primary.green,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.xs,
  },
  mainImageText: {
    color: theme.colors.text.inverse,
    fontSize: 10,
    fontWeight: '600',
  },
  locationCard: {
    margin: theme.spacing.md,
    marginTop: 0,
    marginBottom: theme.spacing.sm,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  locationAddress: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  locationCoords: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  detailsCard: {
    margin: theme.spacing.md,
    marginTop: 0,
    marginBottom: theme.spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  detailLabel: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    textAlign: 'right',
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  actionsCard: {
    margin: theme.spacing.md,
    marginTop: 0,
    marginBottom: theme.spacing.xl,
  },
  statusActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginRight: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  statusButtonActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  statusButtonText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
  },
  statusButtonTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
  },
  modalBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContent: {
    flex: 1,
    marginTop: 50,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
  },
  modalTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  modalImageContainer: {
    flex: 1,
  },
  modalImage: {
    width: width,
    height: height - 200,
  },
  modalFooter: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    alignItems: 'center',
  },
  imageInfo: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorTitle: {
    fontSize: theme.typography.fontSize.xl,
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
});

export default ReportDetailPage;
