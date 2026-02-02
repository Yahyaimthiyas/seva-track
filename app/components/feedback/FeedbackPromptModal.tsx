import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  BackHandler
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface FeedbackPromptModalProps {
  visible: boolean;
  reportId: string;
  reportTitle: string;
  onProvideFeedback: () => void;
  onDismiss: () => void;
  onRemindLater: () => void;
}

export const FeedbackPromptModal: React.FC<FeedbackPromptModalProps> = ({
  visible,
  reportId,
  reportTitle,
  onProvideFeedback,
  onDismiss,
  onRemindLater
}) => {
  const [slideAnim] = useState(new Animated.Value(screenHeight));
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      // Animate in
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 65,
          friction: 11,
          useNativeDriver: true,
        }),
      ]).start();

      // Handle Android back button
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        handleDismiss();
        return true;
      });

      return () => backHandler.remove();
    } else {
      // Animate out
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: screenHeight,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: screenHeight,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const handleProvideFeedback = () => {
    handleDismiss();
    setTimeout(() => {
      onProvideFeedback();
    }, 300);
  };

  const handleRemindLater = () => {
    handleDismiss();
    setTimeout(() => {
      onRemindLater();
    }, 300);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <Animated.View 
        style={[
          styles.overlay,
          {
            opacity: fadeAnim,
          }
        ]}
      >
        <BlurView intensity={20} style={styles.blurView}>
          <TouchableOpacity 
            style={styles.backdrop} 
            activeOpacity={1}
            onPress={handleDismiss}
          />
          
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ translateY: slideAnim }],
              }
            ]}
          >
            <View style={styles.handle} />
            
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <MaterialCommunityIcons name="check-circle" size={48} color="#34C759" />
              </View>
              <Text style={styles.title}>Report Resolved! 🎉</Text>
              <Text style={styles.subtitle}>
                Your report has been successfully resolved
              </Text>
            </View>

            {/* Report Info */}
            <View style={styles.reportInfo}>
              <Text style={styles.reportLabel}>Report:</Text>
              <Text style={styles.reportTitle} numberOfLines={2}>
                {reportTitle}
              </Text>
            </View>

            {/* Feedback Request */}
            <View style={styles.feedbackRequest}>
              <MaterialCommunityIcons name="star-outline" size={32} color="#FF9933" />
              <Text style={styles.feedbackTitle}>Share Your Experience</Text>
              <Text style={styles.feedbackDescription}>
                Help us improve our services by rating the resolution quality and sharing your feedback.
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={handleProvideFeedback}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="star" size={20} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>Rate & Review</Text>
              </TouchableOpacity>

              <View style={styles.secondaryButtons}>
                <TouchableOpacity
                  style={[styles.button, styles.secondaryButton]}
                  onPress={handleRemindLater}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="clock-outline" size={18} color="#666" />
                  <Text style={styles.secondaryButtonText}>Remind Later</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.secondaryButton]}
                  onPress={handleDismiss}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="close" size={18} color="#666" />
                  <Text style={styles.secondaryButtonText}>Skip</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Benefits */}
            <View style={styles.benefits}>
              <Text style={styles.benefitsTitle}>Why provide feedback?</Text>
              <View style={styles.benefitsList}>
                <View style={styles.benefitItem}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#4A90E2" />
                  <Text style={styles.benefitText}>Help improve service quality</Text>
                </View>
                <View style={styles.benefitItem}>
                  <MaterialCommunityIcons name="account-group" size={16} color="#4A90E2" />
                  <Text style={styles.benefitText}>Support your community</Text>
                </View>
                <View style={styles.benefitItem}>
                  <MaterialCommunityIcons name="shield-check" size={16} color="#4A90E2" />
                  <Text style={styles.benefitText}>Ensure accountability</Text>
                </View>
              </View>
            </View>
          </Animated.View>
        </BlurView>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  blurView: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 34,
    maxHeight: screenHeight * 0.85,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2C3E50',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
    lineHeight: 22,
  },
  reportInfo: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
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
  feedbackRequest: {
    alignItems: 'center',
    marginBottom: 32,
  },
  feedbackTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    marginTop: 12,
    marginBottom: 8,
  },
  feedbackDescription: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  actionButtons: {
    marginBottom: 24,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: '#FF9933',
    marginBottom: 12,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  benefits: {
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingTop: 20,
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 12,
    textAlign: 'center',
  },
  benefitsList: {
    gap: 8,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  benefitText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
});

export default FeedbackPromptModal;
