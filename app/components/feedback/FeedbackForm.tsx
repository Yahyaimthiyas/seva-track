import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  Switch
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FeedbackService, CreateFeedbackData } from '../../services/feedbackService';

interface FeedbackFormProps {
  reportId: string;
  reportTitle: string;
  onFeedbackSubmitted?: () => void;
  onCancel?: () => void;
}

interface StarRatingProps {
  rating: number;
  onRatingChange: (rating: number) => void;
  size?: number;
  readonly?: boolean;
}

const StarRating: React.FC<StarRatingProps> = ({ 
  rating, 
  onRatingChange, 
  size = 32, 
  readonly = false 
}) => {
  return (
    <View style={styles.starContainer}>
      {[1, 2, 3, 4, 5].map((star) => (
        <TouchableOpacity
          key={star}
          onPress={() => !readonly && onRatingChange(star)}
          disabled={readonly}
          style={styles.starButton}
        >
          <MaterialCommunityIcons
            name={star <= rating ? 'star' : 'star-outline'}
            size={size}
            color={star <= rating ? '#FFD700' : '#E0E0E0'}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
};

export const FeedbackForm: React.FC<FeedbackFormProps> = ({
  reportId,
  reportTitle,
  onFeedbackSubmitted,
  onCancel
}) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please provide a rating before submitting your feedback.');
      return;
    }

    if (comment.trim().length < 10) {
      Alert.alert('Comment Required', 'Please provide a comment with at least 10 characters.');
      return;
    }

    setIsSubmitting(true);

    try {
      const feedbackData: CreateFeedbackData = {
        reportId,
        rating,
        comment: comment.trim(),
        isAnonymous
      };

      await FeedbackService.createFeedback(feedbackData);

      Alert.alert(
        'Thank You!',
        'Your feedback has been submitted successfully. It helps us improve our services.',
        [
          {
            text: 'OK',
            onPress: () => {
              onFeedbackSubmitted?.();
            }
          }
        ]
      );

    } catch (error) {
      console.error('Error submitting feedback:', error);
      Alert.alert(
        'Submission Failed',
        error.message || 'Failed to submit feedback. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [rating, comment, isAnonymous, reportId, onFeedbackSubmitted]);

  const getRatingText = (rating: number): string => {
    switch (rating) {
      case 1: return 'Very Poor';
      case 2: return 'Poor';
      case 3: return 'Average';
      case 4: return 'Good';
      case 5: return 'Excellent';
      default: return 'Select Rating';
    }
  };

  const getRatingColor = (rating: number): string => {
    switch (rating) {
      case 1: return '#FF3B30';
      case 2: return '#FF9500';
      case 3: return '#FFCC00';
      case 4: return '#34C759';
      case 5: return '#30D158';
      default: return '#8E8E93';
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <MaterialCommunityIcons name="comment-text" size={48} color="#FF9933" />
        <Text style={styles.title}>Share Your Feedback</Text>
        <Text style={styles.subtitle}>Help us improve our services</Text>
      </View>

      {/* Report Info */}
      <View style={styles.reportInfo}>
        <Text style={styles.reportLabel}>Report:</Text>
        <Text style={styles.reportTitle} numberOfLines={2}>
          {reportTitle}
        </Text>
      </View>

      {/* Rating Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How would you rate the resolution?</Text>
        <StarRating rating={rating} onRatingChange={setRating} />
        <Text style={[styles.ratingText, { color: getRatingColor(rating) }]}>
          {getRatingText(rating)}
        </Text>
      </View>

      {/* Comment Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Share your experience</Text>
        <Text style={styles.sectionSubtitle}>
          Tell us about the quality of resolution, response time, and overall satisfaction
        </Text>
        <TextInput
          style={styles.commentInput}
          placeholder="Write your detailed feedback here..."
          placeholderTextColor="#999"
          value={comment}
          onChangeText={setComment}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          maxLength={500}
        />
        <Text style={styles.characterCount}>
          {comment.length}/500 characters
        </Text>
      </View>

      {/* Anonymous Option */}
      <View style={styles.section}>
        <View style={styles.anonymousContainer}>
          <View style={styles.anonymousInfo}>
            <MaterialCommunityIcons 
              name={isAnonymous ? "account-off" : "account"} 
              size={24} 
              color="#666" 
            />
            <View style={styles.anonymousText}>
              <Text style={styles.anonymousTitle}>Submit Anonymously</Text>
              <Text style={styles.anonymousSubtitle}>
                Your email will not be visible to others
              </Text>
            </View>
          </View>
          <Switch
            value={isAnonymous}
            onValueChange={setIsAnonymous}
            trackColor={{ false: '#E0E0E0', true: '#FF9933' }}
            thumbColor={isAnonymous ? '#FFFFFF' : '#FFFFFF'}
          />
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.button, styles.cancelButton]}
          onPress={onCancel}
          disabled={isSubmitting}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.button, 
            styles.submitButton,
            (rating === 0 || comment.trim().length < 10 || isSubmitting) && styles.disabledButton
          ]}
          onPress={handleSubmit}
          disabled={rating === 0 || comment.trim().length < 10 || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <MaterialCommunityIcons name="send" size={20} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>Submit Feedback</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Guidelines */}
      <View style={styles.guidelines}>
        <Text style={styles.guidelinesTitle}>Feedback Guidelines:</Text>
        <Text style={styles.guidelinesText}>
          • Be specific about what worked well or could be improved{'\n'}
          • Focus on the resolution quality and response time{'\n'}
          • Keep your feedback constructive and helpful{'\n'}
          • Your feedback helps improve services for everyone
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2C3E50',
    marginTop: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 4,
    textAlign: 'center',
  },
  reportInfo: {
    backgroundColor: '#FFFFFF',
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  reportLabel: {
    fontSize: 14,
    color: '#7F8C8D',
    fontWeight: '500',
    marginBottom: 4,
  },
  reportTitle: {
    fontSize: 16,
    color: '#2C3E50',
    fontWeight: '600',
    lineHeight: 22,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#7F8C8D',
    marginBottom: 16,
    lineHeight: 20,
  },
  starContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 16,
  },
  starButton: {
    marginHorizontal: 4,
    padding: 4,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#2C3E50',
    backgroundColor: '#FAFAFA',
    minHeight: 120,
    fontFamily: 'System',
  },
  characterCount: {
    fontSize: 12,
    color: '#999',
    textAlign: 'right',
    marginTop: 8,
  },
  anonymousContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  anonymousInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  anonymousText: {
    marginLeft: 12,
    flex: 1,
  },
  anonymousTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  anonymousSubtitle: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  cancelButton: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7F8C8D',
  },
  submitButton: {
    backgroundColor: '#FF9933',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  disabledButton: {
    backgroundColor: '#E0E0E0',
  },
  guidelines: {
    backgroundColor: '#F0F8FF',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4A90E2',
  },
  guidelinesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  guidelinesText: {
    fontSize: 13,
    color: '#5A6C7D',
    lineHeight: 18,
  },
});

export default FeedbackForm;
