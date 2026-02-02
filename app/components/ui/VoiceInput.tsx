import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Alert, ToastAndroid, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { VoiceInputService } from '../../services/voiceInputService';
import { theme } from '../../design/theme';

interface VoiceInputProps {
  onTextReceived: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const VoiceInput: React.FC<VoiceInputProps> = ({
  onTextReceived,
  placeholder = "Tap to record voice input",
  disabled = false,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [language, setLanguage] = useState('en-IN');
  const pulseAnim = new Animated.Value(1);
  const scaleAnim = new Animated.Value(1);

  // Detect device language on component mount
  useEffect(() => {
    // Simple language detection - default to English (India)
    // In a real app, you could use expo-localization or check device settings
    setLanguage('en-IN'); // Default to English (India)
  }, []);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    if (isRecording) {
      // Start pulse animation
      const pulse = () => {
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ]).start(() => {
          if (isRecording) pulse();
        });
      };
      pulse();

      // Start recording timer
      interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      pulseAnim.setValue(1);
      setRecordingTime(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert('Voice Input', message);
    }
  };

  const handleStartRecording = async () => {
    if (disabled || isProcessing || isRecording) return;

    try {
      await startRecording();
    } catch (error) {
      console.error('Voice input error:', error);
      showToast('Failed to start recording. Please check microphone permissions.');
    }
  };

  const handleStopRecording = async () => {
    if (!isRecording || isProcessing) return;

    try {
      await stopRecording();
    } catch (error) {
      console.error('Voice input error:', error);
      showToast('Failed to process recording. Please try again.');
    }
  };

  const handleCancelRecording = async () => {
    if (!isRecording) return;

    try {
      await VoiceInputService.cleanup();
      setIsRecording(false);
      setInterimText('');
      setRecordingTime(0);
      
      // Reset animations
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
      }).start();
      
      showToast('Recording cancelled');
    } catch (error) {
      console.error('Failed to cancel recording:', error);
    }
  };

  const startRecording = async () => {
    try {
      await VoiceInputService.startRecording();
      setIsRecording(true);
      setInterimText('Listening...');
      
      // Scale animation when starting
      Animated.spring(scaleAnim, {
        toValue: 1.1,
        useNativeDriver: true,
      }).start();

      // Start simulating interim text updates (in real app, this would come from speech service)
      setTimeout(() => {
        if (isRecording) {
          setInterimText('Detecting speech...');
        }
      }, 1000);
    } catch (error) {
      console.error('Failed to start recording:', error);
      throw error;
    }
  };

  const stopRecording = async () => {
    try {
      setIsProcessing(true);
      setIsRecording(false);
      setInterimText('Processing...');
      
      // Reset scale animation
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
      }).start();

      const audioUri = await VoiceInputService.stopRecording();
      
      if (audioUri) {
        // Convert speech to text with language preference
        const result = await VoiceInputService.convertSpeechToText(audioUri, language);
        
        // Check confidence and text quality
        if (result.confidence < 0.7) {
          showToast("Couldn't recognize speech clearly, please try again");
          setInterimText('');
          return;
        }

        // Validate text content (check if it's relevant)
        const cleanText = result.text.trim();
        if (!cleanText || cleanText.length < 3 || isIrrelevantText(cleanText)) {
          showToast("No valid speech detected");
          setInterimText('');
          return;
        }

        // Success - send text to parent component
        onTextReceived(cleanText);
        setInterimText('');
        showToast("Speech recognized successfully!");
      } else {
        showToast("No audio recorded");
      }
    } catch (error) {
      console.error('Failed to stop recording:', error);
      showToast("Failed to process recording. Please try again.");
      setInterimText('');
    } finally {
      setIsProcessing(false);
    }
  };

  // Helper function to filter out irrelevant text
  const isIrrelevantText = (text: string): boolean => {
    const irrelevantPatterns = [
      /^(uh|um|ah|er|hmm|hm)$/i,
      /^(hello|hi|hey|test|testing)$/i,
      /^[^a-zA-Z0-9\s]+$/,  // Only symbols/punctuation
    ];
    
    return irrelevantPatterns.some(pattern => pattern.test(text.trim()));
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getButtonColor = () => {
    if (disabled) return theme.colors.neutral[400];
    if (isRecording) return theme.colors.semantic.error;
    if (isProcessing) return theme.colors.primary.saffron;
    return theme.colors.primary.green;
  };

  const getIconName = () => {
    if (isProcessing) return 'loading';
    if (isRecording) return 'stop';
    return 'microphone';
  };

  const getStatusText = () => {
    if (isProcessing) return 'Processing...';
    if (isRecording) return `Recording... ${formatTime(recordingTime)}`;
    return placeholder;
  };

  return (
    <View style={styles.container}>
      {/* Main Recording Button */}
      <TouchableOpacity
        style={[styles.button, { backgroundColor: getButtonColor() }]}
        onPress={isRecording ? handleStopRecording : handleStartRecording}
        disabled={disabled || isProcessing}
        activeOpacity={0.8}
      >
        <Animated.View
          style={[
            styles.iconContainer,
            {
              transform: [
                { scale: isRecording ? pulseAnim : scaleAnim }
              ]
            }
          ]}
        >
          <MaterialCommunityIcons
            name={getIconName() as any}
            size={32}
            color="#fff"
          />
        </Animated.View>
      </TouchableOpacity>
      
      {/* Cancel Button (only show when recording) */}
      {isRecording && (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleCancelRecording}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="close"
            size={20}
            color={theme.colors.semantic.error}
          />
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      )}
      
      <View style={styles.textContainer}>
        <Text style={[
          styles.statusText,
          isRecording && styles.recordingText,
          isProcessing && styles.processingText
        ]}>
          {getStatusText()}
        </Text>
        
        {/* Live Interim Text Display */}
        {interimText && (
          <View style={styles.interimContainer}>
            <Text style={styles.interimText}>
              {interimText}
            </Text>
          </View>
        )}
        
        {isRecording && (
          <Text style={styles.instructionText}>
            Tap the microphone to stop • Tap Cancel to discard
          </Text>
        )}
        
        {isProcessing && (
          <Text style={styles.instructionText}>
            Converting speech to text...
          </Text>
        )}
        
        {!isRecording && !isProcessing && (
          <Text style={styles.instructionText}>
            Language: {language === 'hi-IN' ? 'Hindi' : 'English (India)'}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
  },
  button: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    marginTop: theme.spacing.md,
    alignItems: 'center',
  },
  statusText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    textAlign: 'center' as const,
    fontWeight: '500' as const,
  },
  recordingText: {
    color: theme.colors.semantic.error,
    fontWeight: '600' as const,
  },
  processingText: {
    color: theme.colors.primary.saffron,
    fontWeight: '600' as const,
  },
  instructionText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.tertiary,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    fontStyle: 'italic',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    backgroundColor: 'rgba(220, 53, 69, 0.1)',
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.semantic.error,
  },
  cancelText: {
    marginLeft: theme.spacing.xs,
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.semantic.error,
    fontWeight: '500' as const,
  },
  interimContainer: {
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: 'rgba(69, 183, 209, 0.1)',
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.primary.navy,
    maxWidth: '90%',
  },
  interimText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.primary.navy,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

export default VoiceInput;
