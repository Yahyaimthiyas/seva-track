import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system';

export interface VoiceInputResult {
  text: string;
  confidence: number;
}

export class VoiceInputService {
  private static recording: Audio.Recording | null = null;
  private static isRecording = false;

  static async requestPermissions(): Promise<boolean> {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('Failed to request audio permissions:', error);
      return false;
    }
  }

  static async startRecording(): Promise<void> {
    try {
      if (this.isRecording) {
        throw new Error('Already recording');
      }

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        throw new Error('Audio permission not granted');
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      this.recording = recording;
      this.isRecording = true;
    } catch (error) {
      console.error('Failed to start recording:', error);
      throw error;
    }
  }

  static async stopRecording(): Promise<string | null> {
    try {
      if (!this.recording || !this.isRecording) {
        throw new Error('No active recording');
      }

      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      
      this.recording = null;
      this.isRecording = false;

      return uri;
    } catch (error) {
      console.error('Failed to stop recording:', error);
      throw error;
    }
  }

  static getRecordingStatus(): boolean {
    return this.isRecording;
  }

  // Mock speech-to-text conversion (in a real app, you'd use a service like Google Speech-to-Text)
  static async convertSpeechToText(audioUri: string, language: string = 'en-IN'): Promise<VoiceInputResult> {
    try {
      // This is a mock implementation
      // In a real app, you would send the audio file to a speech-to-text service
      
      // For demo purposes, we'll return some sample text based on timing
      const duration = await this.getAudioDuration(audioUri);
      
      const mockResponses = [
        "There is a large pothole on the main road near the market",
        "Streetlight is not working in sector 5",
        "Garbage bin is overflowing near the bus stop",
        "Water pipe is leaking on the street",
        "Traffic signal is malfunctioning at the intersection"
      ];

      const randomIndex = Math.floor(Math.random() * mockResponses.length);
      
      return {
        text: mockResponses[randomIndex],
        confidence: 0.85 + Math.random() * 0.1 // Mock confidence between 0.85-0.95
      };
    } catch (error) {
      console.error('Failed to convert speech to text:', error);
      throw new Error('Speech recognition failed');
    }
  }

  private static async getAudioDuration(uri: string): Promise<number> {
    try {
      const { sound } = await Audio.Sound.createAsync({ uri });
      const status = await sound.getStatusAsync();
      await sound.unloadAsync();
      
      if (status.isLoaded) {
        return status.durationMillis || 0;
      }
      return 0;
    } catch (error) {
      console.error('Failed to get audio duration:', error);
      return 0;
    }
  }

  // Text-to-speech for feedback
  static async speak(text: string, options?: Speech.SpeechOptions): Promise<void> {
    try {
      const defaultOptions: Speech.SpeechOptions = {
        language: 'en-IN', // Indian English
        pitch: 1.0,
        rate: 0.9,
        ...options,
      };

      await Speech.speak(text, defaultOptions);
    } catch (error) {
      console.error('Failed to speak text:', error);
    }
  }

  static stopSpeaking(): void {
    Speech.stop();
  }

  // Cleanup method
  static async cleanup(): Promise<void> {
    try {
      if (this.recording && this.isRecording) {
        await this.recording.stopAndUnloadAsync();
        this.recording = null;
        this.isRecording = false;
      }
      Speech.stop();
    } catch (error) {
      console.error('Failed to cleanup voice service:', error);
    }
  }
}
