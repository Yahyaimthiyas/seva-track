import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  Dimensions,
  Modal,
  Alert
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
// Removed Picker import - using custom dropdown instead
import { useFirestoreReports } from '../../hooks/useFirestoreReports';
import { Report, ReportQueryOptions, FirestoreReportService } from '../../services/firestoreReportService';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';
import { auth } from '../../config/firebase';
import { ReportSharingModal } from '../features/ReportSharingModal';

const { width } = Dimensions.get('window');

// Complete list of all 24 Jharkhand Districts
const JHARKHAND_DISTRICTS = [
  "All Districts",
  "Bokaro",
  "Chatra", 
  "Deoghar",
  "Dhanbad",
  "Dumka",
  "East Singhbhum",
  "Garhwa",
  "Giridih",
  "Godda",
  "Gumla",
  "Hazaribagh",
  "Jamtara",
  "Khunti",
  "Koderma",
  "Latehar",
  "Lohardaga",
  "Pakur",
  "Palamu",
  "Ramgarh",
  "Ranchi",
  "Sahebganj",
  "Saraikela Kharsawan",
  "Simdega",
  "West Singhbhum"
];

interface IssueDetailModalProps {
  report: Report | null;
  visible: boolean;
  onClose: () => void;
  onUpvote: (reportId: string) => void;
  onVerify: (reportId: string) => void;
  onShare: (report: Report) => void;
}

const IssueDetailModal: React.FC<IssueDetailModalProps> = ({
  report,
  visible,
  onClose,
  onUpvote,
  onVerify,
  onShare
}) => {
  if (!report) return null;

  const mainImage = report.images.find(img => img.isMain) || report.images[0];
  const hasUserUpvoted = report.upvotes.some(upvote => upvote.userId === auth.currentUser?.uid);
  const hasUserVerified = report.communityVerification.verifiedBy.includes(auth.currentUser?.uid || '');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        {/* Header */}
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Issue Details</Text>
          <View style={styles.modalHeaderActions}>
            <TouchableOpacity onPress={() => onShare(report)} style={styles.shareButton}>
              <MaterialCommunityIcons name="share-variant" size={24} color={theme.colors.primary.blue} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.modalContent}>
          {/* Image */}
          {mainImage && (
            <Image
              source={{ uri: mainImage.base64 }}
              style={styles.modalImage}
              resizeMode="cover"
            />
          )}

          {/* Title */}
          <Text style={styles.issueTitle}>{report.title}</Text>

          {/* Description */}
          <Text style={styles.issueDescription}>{report.description}</Text>

          {/* Tracking ID */}
          <View style={styles.trackingContainer}>
            <Text style={styles.trackingLabel}>Tracking ID:</Text>
            <Text style={styles.trackingId}>{report.trackingId}</Text>
          </View>

          {/* Location */}
          <View style={styles.locationContainer}>
            <Text style={styles.locationLabel}>Location:</Text>
            <Text style={styles.locationText}>
              {report.location.address || `${report.location.latitude.toFixed(4)}, ${report.location.longitude.toFixed(4)}`}
            </Text>
          </View>

          {/* Category & Status */}
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Category:</Text>
              <Text style={styles.metaValue}>{report.category}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Status:</Text>
              <Text style={[styles.metaValue, { color: getStatusColor(report.status) }]}>
                {report.status.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Upvotes */}
          <TouchableOpacity 
            style={[styles.upvoteButton, hasUserUpvoted && styles.upvoteButtonActive]}
            onPress={() => onUpvote(report.id!)}
          >
            <MaterialCommunityIcons 
              name="thumb-up" 
              size={20} 
              color={hasUserUpvoted ? theme.colors.text.inverse : theme.colors.text.secondary} 
            />
            <Text style={[styles.upvoteText, hasUserUpvoted && styles.upvoteTextActive]}>
              {report.upvoteCount} Upvotes
            </Text>
          </TouchableOpacity>

          {/* Reported By */}
          <View style={styles.reporterContainer}>
            <Text style={styles.reporterLabel}>Reported By:</Text>
            <Text style={styles.reporterName}>{report.userEmail || 'Anonymous'}</Text>
          </View>

          {/* Community Verification */}
          <View style={styles.verificationContainer}>
            <Text style={styles.verificationTitle}>Community Verification</Text>
            <View style={styles.verificationAvatars}>
              {[...Array(3)].map((_, index) => (
                <View 
                  key={index} 
                  style={[
                    styles.verificationAvatar,
                    index < report.communityVerification.verificationCount && styles.verificationAvatarActive
                  ]}
                >
                  <MaterialCommunityIcons 
                    name="account" 
                    size={16} 
                    color={index < report.communityVerification.verificationCount ? theme.colors.text.inverse : theme.colors.text.tertiary} 
                  />
                </View>
              ))}
              <Text style={styles.verificationText}>
                {report.communityVerification.verificationCount} citizen(s) verified this issue.
              </Text>
            </View>
            
            {report.communityVerification.isVerified ? (
              <View style={styles.verifiedBadge}>
                <MaterialCommunityIcons name="check-circle" size={16} color={theme.colors.text.inverse} />
                <Text style={styles.verifiedText}>Verified</Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={[styles.verifyButton, hasUserVerified && styles.verifyButtonDisabled]}
                onPress={() => onVerify(report.id!)}
                disabled={hasUserVerified}
              >
                <Text style={styles.verifyButtonText}>
                  {hasUserVerified ? 'Already Verified' : 'Verify Issue'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const getStatusColor = (status: string): string => {
  switch (status) {
    case 'pending': return theme.colors.semantic.warning;
    case 'in_progress': return theme.colors.primary.blue;
    case 'resolved': return theme.colors.primary.green;
    case 'rejected': return theme.colors.semantic.error;
    default: return theme.colors.text.secondary;
  }
};

export const CommunityPage: React.FC = () => {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All Districts');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [sharingModalVisible, setSharingModalVisible] = useState(false);
  const [reportToShare, setReportToShare] = useState<Report | null>(null);
  // Migration state removed - no longer needed

  // Initialize query options - Use simple query without district filter initially
  const initialOptions: ReportQueryOptions = useMemo(() => ({
    limit: 20,
    orderBy: 'createdAt',
    orderDirection: 'desc'
  }), []);

  const {
    reports: allReports,
    loading,
    error,
    hasMore,
    refresh,
    loadMore,
    filterReports
  } = useFirestoreReports(initialOptions);

  // Filter reports by district on client side to avoid Firebase index requirement
  const reports = useMemo(() => {
    if (selectedDistrict === 'All Districts') {
      return allReports;
    }
    return allReports.filter(report => report.district === selectedDistrict);
  }, [allReports, selectedDistrict]);

  // Handle district change - Use client-side filtering to avoid Firebase index requirement
  const handleDistrictChange = useCallback((district: string) => {
    setSelectedDistrict(district);
    setDropdownVisible(false);
  }, []);

  // Handle report press
  const handleReportPress = useCallback((report: Report) => {
    setSelectedReport(report);
    setModalVisible(true);
  }, []);

  // Handle upvote
  const handleUpvote = useCallback(async (reportId: string) => {
    try {
      const report = reports.find(r => r.id === reportId);
      if (!report) return;

      const hasUpvoted = report.upvotes.some(upvote => upvote.userId === auth.currentUser?.uid);
      
      if (hasUpvoted) {
        await FirestoreReportService.removeUpvote(reportId);
      } else {
        await FirestoreReportService.upvoteReport(reportId);
      }
      
      await refresh();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  }, [reports, refresh]);

  // Handle verification
  const handleVerify = useCallback(async (reportId: string) => {
    try {
      await FirestoreReportService.verifyReport(reportId);
      await refresh();
      Alert.alert('Success', 'Thank you for verifying this issue!');
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  }, [refresh]);

  // Handle share
  const handleShare = useCallback((report: Report) => {
    setReportToShare(report);
    setSharingModalVisible(true);
    setModalVisible(false); // Close detail modal if open
  }, []);

  // Migration completed - removed to prevent infinite loading

  // Render report card
  const renderReportCard = ({ item: report }: { item: Report }) => {
    const mainImage = report.images.find(img => img.isMain) || report.images[0];
    const hasUserUpvoted = report.upvotes.some(upvote => upvote.userId === auth.currentUser?.uid);

    return (
      <Card style={styles.reportCard}>
        <TouchableOpacity
          style={styles.reportContent}
          onPress={() => handleReportPress(report)}
          activeOpacity={0.7}
        >
          {/* Image */}
          {mainImage && (
            <Image
              source={{ uri: mainImage.base64 }}
              style={styles.reportImage}
              resizeMode="cover"
            />
          )}

          {/* Content */}
          <View style={styles.reportInfo}>
            <Text style={styles.reportTitle} numberOfLines={2}>
              {report.title}
            </Text>
            <Text style={styles.reportDescription} numberOfLines={2}>
              {report.description}
            </Text>
            
            {/* Action buttons row */}
            <View style={styles.reportActions}>
              {/* Upvote button */}
              <TouchableOpacity 
                style={[styles.upvoteButtonSmall, hasUserUpvoted && styles.upvoteButtonSmallActive]}
                onPress={() => handleUpvote(report.id!)}
              >
                <MaterialCommunityIcons 
                  name="thumb-up" 
                  size={16} 
                  color={hasUserUpvoted ? theme.colors.text.inverse : theme.colors.text.secondary} 
                />
                <Text style={[styles.upvoteTextSmall, hasUserUpvoted && styles.upvoteTextSmallActive]}>
                  {report.upvoteCount}
                </Text>
              </TouchableOpacity>
              
              {/* Share button */}
              <TouchableOpacity 
                style={styles.shareButtonSmall}
                onPress={() => handleShare(report)}
              >
                <MaterialCommunityIcons 
                  name="share-variant" 
                  size={16} 
                  color={theme.colors.primary.blue} 
                />
                <Text style={styles.shareTextSmall}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Community Reports</Text>
        <TouchableOpacity onPress={refresh} disabled={loading}>
          <MaterialCommunityIcons 
            name="refresh" 
            size={24} 
            color={loading ? theme.colors.text.tertiary : theme.colors.primary.green} 
          />
        </TouchableOpacity>
      </View>

      {/* District Selector */}
      <View style={styles.districtContainer}>
        <Text style={styles.districtLabel}>Select District:</Text>
        <TouchableOpacity 
          style={styles.dropdownButton}
          onPress={() => setDropdownVisible(!dropdownVisible)}
        >
          <Text style={styles.dropdownButtonText}>{selectedDistrict}</Text>
          <MaterialCommunityIcons 
            name={dropdownVisible ? "chevron-up" : "chevron-down"} 
            size={24} 
            color={theme.colors.text.secondary} 
          />
        </TouchableOpacity>
        
        {dropdownVisible && (
          <View style={styles.dropdownList}>
            <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
              {JHARKHAND_DISTRICTS.map(district => (
                <TouchableOpacity
                  key={district}
                  style={[
                    styles.dropdownItem,
                    selectedDistrict === district && styles.dropdownItemSelected
                  ]}
                  onPress={() => handleDistrictChange(district)}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    selectedDistrict === district && styles.dropdownItemTextSelected
                  ]}>
                    {district}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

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
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary.green} />
              <Text style={styles.emptyTitle}>Loading Reports...</Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons 
                name="file-document-outline" 
                size={64} 
                color={theme.colors.text.tertiary} 
              />
              <Text style={styles.emptyTitle}>No Reports Found</Text>
              <Text style={styles.emptySubtitle}>
                No community reports found for {selectedDistrict}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          hasMore && loading ? (
            <View style={styles.loadMoreContainer}>
              <ActivityIndicator size="small" color={theme.colors.primary.green} />
              <Text style={styles.loadMoreText}>Loading more reports...</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Issue Detail Modal */}
      <IssueDetailModal
        report={selectedReport}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onUpvote={handleUpvote}
        onVerify={handleVerify}
        onShare={handleShare}
      />

      {/* Report Sharing Modal */}
      <ReportSharingModal
        report={reportToShare}
        visible={sharingModalVisible}
        onClose={() => {
          setSharingModalVisible(false);
          setReportToShare(null);
        }}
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
  districtContainer: {
    backgroundColor: theme.colors.background.primary,
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  districtLabel: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  dropdownButtonText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    flex: 1,
  },
  dropdownList: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    maxHeight: 200,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  dropdownScroll: {
    maxHeight: 200,
  },
  dropdownItem: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  dropdownItemSelected: {
    backgroundColor: theme.colors.primary.green,
  },
  dropdownItemText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
  },
  dropdownItemTextSelected: {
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
    flexDirection: 'row',
    padding: theme.spacing.md,
  },
  reportImage: {
    width: 80,
    height: 80,
    borderRadius: theme.borderRadius.md,
    marginRight: theme.spacing.md,
  },
  reportInfo: {
    flex: 1,
  },
  reportTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  reportDescription: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    lineHeight: 18,
    marginBottom: theme.spacing.sm,
  },
  upvoteButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  upvoteButtonSmallActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  upvoteTextSmall: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  upvoteTextSmallActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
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
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: theme.colors.background.primary,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  modalTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  modalContent: {
    flex: 1,
    padding: theme.spacing.md,
  },
  modalImage: {
    width: '100%',
    height: 200,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
  },
  issueTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  issueDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  trackingContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.sm,
  },
  trackingLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.sm,
  },
  trackingId: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.primary.blue,
    fontWeight: '600',
  },
  locationContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  locationLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.sm,
  },
  locationText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  metaValue: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    textTransform: 'capitalize',
  },
  upvoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  upvoteButtonActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  upvoteText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    fontWeight: '600',
  },
  upvoteTextActive: {
    color: theme.colors.text.inverse,
  },
  reporterContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.lg,
  },
  reporterLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.sm,
  },
  reporterName: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  verificationContainer: {
    backgroundColor: theme.colors.background.secondary,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
  },
  verificationTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  verificationAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  verificationAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.background.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
    borderWidth: 2,
    borderColor: theme.colors.border.light,
  },
  verificationAvatarActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  verificationText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    flex: 1,
    marginLeft: theme.spacing.sm,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.primary.green,
    borderRadius: theme.borderRadius.md,
  },
  verifiedText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.inverse,
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  verifyButton: {
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.primary.blue,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  verifyButtonDisabled: {
    backgroundColor: theme.colors.text.tertiary,
  },
  verifyButtonText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  // New styles for sharing functionality
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shareButton: {
    padding: theme.spacing.sm,
    marginRight: theme.spacing.xs,
  },
  reportActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
  },
  shareButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: 'rgba(69, 183, 209, 0.1)',
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.primary.blue,
  },
  shareTextSmall: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.primary.blue,
    marginLeft: theme.spacing.xs,
    fontWeight: '500',
  },
});

export default CommunityPage;
