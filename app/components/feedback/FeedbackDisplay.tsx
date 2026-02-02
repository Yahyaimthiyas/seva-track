import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FeedbackService, ReportFeedback } from '../../services/feedbackService';

interface FeedbackDisplayProps {
  reportId: string;
  showHeader?: boolean;
  maxItems?: number;
  onFeedbackPress?: (feedback: ReportFeedback) => void;
}

interface StarRatingProps {
  rating: number;
  size?: number;
  showText?: boolean;
}

const StarRating: React.FC<StarRatingProps> = ({ rating, size = 16, showText = false }) => {
  return (
    <View style={styles.starRatingContainer}>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <MaterialCommunityIcons
            key={star}
            name={star <= rating ? 'star' : 'star-outline'}
            size={size}
            color={star <= rating ? '#FFD700' : '#E0E0E0'}
          />
        ))}
      </View>
      {showText && (
        <Text style={styles.ratingText}>
          {rating.toFixed(1)}
        </Text>
      )}
    </View>
  );
};

interface FeedbackItemProps {
  feedback: ReportFeedback;
  onPress?: (feedback: ReportFeedback) => void;
  onHelpfulPress?: (feedbackId: string) => void;
}

const FeedbackItem: React.FC<FeedbackItemProps> = ({ 
  feedback, 
  onPress, 
  onHelpfulPress 
}) => {
  const formatDate = (date: Date): string => {
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else if (diffInHours < 168) { // 7 days
      return `${Math.floor(diffInHours / 24)}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const getRatingColor = (rating: number): string => {
    if (rating >= 4) return '#34C759';
    if (rating >= 3) return '#FFCC00';
    if (rating >= 2) return '#FF9500';
    return '#FF3B30';
  };

  return (
    <TouchableOpacity
      style={styles.feedbackItem}
      onPress={() => onPress?.(feedback)}
      activeOpacity={0.7}
    >
      {/* Header */}
      <View style={styles.feedbackHeader}>
        <View style={styles.userInfo}>
          <MaterialCommunityIcons
            name={feedback.isAnonymous ? "account-off" : "account-circle"}
            size={24}
            color="#666"
          />
          <Text style={styles.userName}>
            {feedback.isAnonymous ? 'Anonymous User' : (feedback.userEmail?.split('@')[0] || 'User')}
          </Text>
          {feedback.isAnonymous && (
            <View style={styles.anonymousBadge}>
              <Text style={styles.anonymousBadgeText}>Anonymous</Text>
            </View>
          )}
        </View>
        <Text style={styles.feedbackDate}>
          {formatDate(feedback.createdAt)}
        </Text>
      </View>

      {/* Rating */}
      <View style={styles.ratingSection}>
        <StarRating rating={feedback.rating} size={18} />
        <View style={[styles.ratingBadge, { backgroundColor: getRatingColor(feedback.rating) }]}>
          <Text style={styles.ratingBadgeText}>
            {feedback.rating}.0
          </Text>
        </View>
      </View>

      {/* Comment */}
      <Text style={styles.feedbackComment} numberOfLines={3}>
        {feedback.comment}
      </Text>

      {/* Footer */}
      <View style={styles.feedbackFooter}>
        {feedback.department && (
          <View style={styles.departmentTag}>
            <MaterialCommunityIcons name="office-building" size={14} color="#666" />
            <Text style={styles.departmentText}>
              {feedback.department}
            </Text>
          </View>
        )}
        
        <TouchableOpacity
          style={styles.helpfulButton}
          onPress={() => onHelpfulPress?.(feedback.id!)}
        >
          <MaterialCommunityIcons name="thumb-up-outline" size={16} color="#666" />
          <Text style={styles.helpfulText}>
            Helpful {feedback.helpfulCount ? `(${feedback.helpfulCount})` : ''}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

export const FeedbackDisplay: React.FC<FeedbackDisplayProps> = ({
  reportId,
  showHeader = true,
  maxItems,
  onFeedbackPress
}) => {
  const [feedbacks, setFeedbacks] = useState<ReportFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [averageRating, setAverageRating] = useState(0);

  const loadFeedbacks = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const reportFeedbacks = await FeedbackService.getReportFeedbacks(reportId);
      
      // Apply max items limit if specified
      const displayFeedbacks = maxItems ? reportFeedbacks.slice(0, maxItems) : reportFeedbacks;
      setFeedbacks(displayFeedbacks);

      // Calculate average rating
      if (reportFeedbacks.length > 0) {
        const totalRating = reportFeedbacks.reduce((sum, feedback) => sum + feedback.rating, 0);
        setAverageRating(totalRating / reportFeedbacks.length);
      } else {
        setAverageRating(0);
      }

    } catch (error) {
      console.error('Error loading feedbacks:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [reportId, maxItems]);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleHelpfulPress = useCallback(async (feedbackId: string) => {
    try {
      await FeedbackService.markFeedbackHelpful(feedbackId);
      // Refresh feedbacks to show updated helpful count
      loadFeedbacks(true);
    } catch (error) {
      console.error('Error marking feedback as helpful:', error);
    }
  }, [loadFeedbacks]);

  const onRefresh = useCallback(() => {
    loadFeedbacks(true);
  }, [loadFeedbacks]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF9933" />
        <Text style={styles.loadingText}>Loading feedback...</Text>
      </View>
    );
  }

  if (feedbacks.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialCommunityIcons name="comment-text-outline" size={64} color="#E0E0E0" />
        <Text style={styles.emptyTitle}>No Feedback Yet</Text>
        <Text style={styles.emptySubtitle}>
          Be the first to share your experience with this resolution
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={['#FF9933']}
          tintColor="#FF9933"
        />
      }
    >
      {showHeader && (
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <MaterialCommunityIcons name="comment-text" size={32} color="#FF9933" />
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>
                Feedback ({feedbacks.length})
              </Text>
              {averageRating > 0 && (
                <View style={styles.averageRating}>
                  <StarRating rating={averageRating} size={16} />
                  <Text style={styles.averageRatingText}>
                    {averageRating.toFixed(1)} average
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      <View style={styles.feedbackList}>
        {feedbacks.map((feedback) => (
          <FeedbackItem
            key={feedback.id}
            feedback={feedback}
            onPress={onFeedbackPress}
            onHelpfulPress={handleHelpfulPress}
          />
        ))}
      </View>

      {maxItems && feedbacks.length >= maxItems && (
        <TouchableOpacity style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>View All Feedback</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#FF9933" />
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    marginLeft: 12,
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
  },
  averageRating: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  averageRatingText: {
    fontSize: 14,
    color: '#7F8C8D',
    marginLeft: 8,
  },
  feedbackList: {
    paddingHorizontal: 16,
  },
  feedbackItem: {
    backgroundColor: '#FFFFFF',
    marginVertical: 6,
    padding: 16,
    borderRadius: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  feedbackHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginLeft: 8,
  },
  anonymousBadge: {
    backgroundColor: '#E8F4FD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 8,
  },
  anonymousBadgeText: {
    fontSize: 12,
    color: '#4A90E2',
    fontWeight: '500',
  },
  feedbackDate: {
    fontSize: 14,
    color: '#7F8C8D',
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  starRatingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stars: {
    flexDirection: 'row',
  },
  ratingText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  ratingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 12,
  },
  ratingBadgeText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  feedbackComment: {
    fontSize: 16,
    color: '#2C3E50',
    lineHeight: 22,
    marginBottom: 12,
  },
  feedbackFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  departmentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F8FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  departmentText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  helpfulButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  helpfulText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF9933',
  },
  viewAllText: {
    fontSize: 16,
    color: '#FF9933',
    fontWeight: '600',
    marginRight: 4,
  },
});

export default FeedbackDisplay;
