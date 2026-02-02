import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import { db } from '../config/firebase';
import { collection, addDoc, query, where, getDocs } from 'firebase/firestore';

export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  rtl: boolean;
  voiceSupported: boolean;
  speechRecognitionSupported: boolean;
  translationSupported: boolean;
  localizedStrings: { [key: string]: string };
}

export interface VoiceInputResult {
  transcript: string;
  confidence: number;
  language: string;
  duration: number;
  alternativeTranscripts?: string[];
}

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence: number;
  alternativeTranslations?: string[];
}

export interface LanguageDetectionResult {
  detectedLanguage: string;
  confidence: number;
  alternativeLanguages: { language: string; confidence: number }[];
}

export interface AccessibilityFeatures {
  textToSpeech: boolean;
  speechToText: boolean;
  highContrast: boolean;
  largeText: boolean;
  screenReader: boolean;
  voiceNavigation: boolean;
}

/**
 * Advanced Multilingual and Accessibility Service
 * Supports multiple Indian languages, voice input/output, and accessibility features
 */
export class AdvancedMultilingualService {
  private static readonly SUPPORTED_LANGUAGES: LanguageConfig[] = [
    {
      code: 'en',
      name: 'English',
      nativeName: 'English',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'Report Issue',
        'report.description': 'Description',
        'report.category': 'Category',
        'report.submit': 'Submit Report',
        'category.pothole': 'Pothole',
        'category.waste': 'Waste Management',
        'category.streetlight': 'Street Light',
        'category.water': 'Water Issue',
        'severity.low': 'Low',
        'severity.medium': 'Medium',
        'severity.high': 'High'
      }
    },
    {
      code: 'hi',
      name: 'Hindi',
      nativeName: 'हिंदी',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'समस्या की रिपोर्ट करें',
        'report.description': 'विवरण',
        'report.category': 'श्रेणी',
        'report.submit': 'रिपोर्ट जमा करें',
        'category.pothole': 'गड्ढा',
        'category.waste': 'कचरा प्रबंधन',
        'category.streetlight': 'स्ट्रीट लाइट',
        'category.water': 'पानी की समस्या',
        'severity.low': 'कम',
        'severity.medium': 'मध्यम',
        'severity.high': 'उच्च'
      }
    },
    {
      code: 'bn',
      name: 'Bengali',
      nativeName: 'বাংলা',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'সমস্যার রিপোর্ট করুন',
        'report.description': 'বিবরণ',
        'report.category': 'বিভাগ',
        'report.submit': 'রিপোর্ট জমা দিন',
        'category.pothole': 'গর্ত',
        'category.waste': 'বর্জ্য ব্যবস্থাপনা',
        'category.streetlight': 'স্ট্রিট লাইট',
        'category.water': 'পানির সমস্যা',
        'severity.low': 'কম',
        'severity.medium': 'মাঝারি',
        'severity.high': 'উচ্চ'
      }
    },
    {
      code: 'te',
      name: 'Telugu',
      nativeName: 'తెలుగు',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'సమస్యను నివేదించండి',
        'report.description': 'వివరణ',
        'report.category': 'వర్గం',
        'report.submit': 'రిపోర్ట్ సమర్పించండి',
        'category.pothole': 'గొయ్యి',
        'category.waste': 'వ్యర్థ పదార్థాల నిర్వహణ',
        'category.streetlight': 'వీధి దీపం',
        'category.water': 'నీటి సమస్య',
        'severity.low': 'తక్కువ',
        'severity.medium': 'మధ్యమ',
        'severity.high': 'అధిక'
      }
    },
    {
      code: 'ta',
      name: 'Tamil',
      nativeName: 'தமிழ்',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'சிக்கலைப் புகாரளிக்கவும்',
        'report.description': 'விளக்கம்',
        'report.category': 'வகை',
        'report.submit': 'அறிக்கையை சமர்ப்பிக்கவும்',
        'category.pothole': 'குழி',
        'category.waste': 'கழிவு மேலாண்மை',
        'category.streetlight': 'தெரு விளக்கு',
        'category.water': 'நீர் பிரச்சினை',
        'severity.low': 'குறைவு',
        'severity.medium': 'நடுத்தர',
        'severity.high': 'உயர்'
      }
    },
    {
      code: 'gu',
      name: 'Gujarati',
      nativeName: 'ગુજરાતી',
      rtl: false,
      voiceSupported: true,
      speechRecognitionSupported: true,
      translationSupported: true,
      localizedStrings: {
        'report.title': 'સમસ્યાની જાણ કરો',
        'report.description': 'વર્ણન',
        'report.category': 'શ્રેણી',
        'report.submit': 'રિપોર્ટ સબમિટ કરો',
        'category.pothole': 'ખાડો',
        'category.waste': 'કચરો વ્યવસ્થાપન',
        'category.streetlight': 'સ્ટ્રીટ લાઇટ',
        'category.water': 'પાણીની સમસ્યા',
        'severity.low': 'ઓછું',
        'severity.medium': 'મધ્યમ',
        'severity.high': 'ઊંચું'
      }
    }
  ];

  private static currentLanguage: string = 'en';
  private static accessibilityFeatures: AccessibilityFeatures = {
    textToSpeech: false,
    speechToText: false,
    highContrast: false,
    largeText: false,
    screenReader: false,
    voiceNavigation: false
  };

  /**
   * Initialize multilingual service with user preferences
   */
  static async initialize(): Promise<void> {
    try {
      // Load saved language preference
      const savedLanguage = await AsyncStorage.getItem('user_language');
      if (savedLanguage) {
        this.currentLanguage = savedLanguage;
      }

      // Load accessibility preferences
      const savedAccessibility = await AsyncStorage.getItem('accessibility_features');
      if (savedAccessibility) {
        this.accessibilityFeatures = JSON.parse(savedAccessibility);
      }

      // Initialize speech services
      await this.initializeSpeechServices();

    } catch (error) {
      console.error('Multilingual service initialization error:', error);
    }
  }

  /**
   * Advanced voice input with multi-language support
   */
  static async startVoiceInput(
    options: {
      language?: string;
      maxDuration?: number;
      enableRealTimeTranscription?: boolean;
      enableLanguageDetection?: boolean;
    } = {}
  ): Promise<VoiceInputResult> {
    const {
      language = this.currentLanguage,
      maxDuration = 60000,
      enableRealTimeTranscription = true,
      enableLanguageDetection = true
    } = options;

    try {
      // Request audio permissions
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Audio permission not granted');
      }

      // Configure audio recording
      const recordingOptions = {
        android: {
          extension: '.wav',
          outputFormat: Audio.RECORDING_OPTION_ANDROID_OUTPUT_FORMAT_DEFAULT,
          audioEncoder: Audio.RECORDING_OPTION_ANDROID_AUDIO_ENCODER_DEFAULT,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.wav',
          outputFormat: Audio.RECORDING_OPTION_IOS_OUTPUT_FORMAT_LINEARPCM,
          audioQuality: Audio.RECORDING_OPTION_IOS_AUDIO_QUALITY_HIGH,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
      };

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(recordingOptions);

      const startTime = Date.now();
      await recording.startAsync();

      // Simulate recording for demo (in production, use actual speech recognition)
      await new Promise(resolve => setTimeout(resolve, 3000));

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      const duration = Date.now() - startTime;

      // Process audio with speech recognition
      const transcriptionResult = await this.processAudioTranscription(uri!, language);

      // Detect language if enabled
      let detectedLanguage = language;
      if (enableLanguageDetection && transcriptionResult.transcript) {
        const detection = await this.detectLanguage(transcriptionResult.transcript);
        detectedLanguage = detection.detectedLanguage;
      }

      return {
        transcript: transcriptionResult.transcript,
        confidence: transcriptionResult.confidence,
        language: detectedLanguage,
        duration,
        alternativeTranscripts: transcriptionResult.alternatives
      };

    } catch (error) {
      console.error('Voice input error:', error);
      throw new Error(`Voice input failed: ${error.message}`);
    }
  }

  /**
   * Advanced text-to-speech with emotion and speed control
   */
  static async speakText(
    text: string,
    options: {
      language?: string;
      rate?: number;
      pitch?: number;
      voice?: string;
      emotion?: 'neutral' | 'happy' | 'sad' | 'urgent';
    } = {}
  ): Promise<void> {
    const {
      language = this.currentLanguage,
      rate = 1.0,
      pitch = 1.0,
      emotion = 'neutral'
    } = options;

    try {
      // Adjust speech parameters based on emotion
      let adjustedRate = rate;
      let adjustedPitch = pitch;

      switch (emotion) {
        case 'urgent':
          adjustedRate = Math.min(rate * 1.2, 2.0);
          adjustedPitch = Math.min(pitch * 1.1, 2.0);
          break;
        case 'happy':
          adjustedPitch = Math.min(pitch * 1.05, 2.0);
          break;
        case 'sad':
          adjustedRate = Math.max(rate * 0.9, 0.1);
          adjustedPitch = Math.max(pitch * 0.95, 0.5);
          break;
      }

      // Use native speech synthesis
      await Speech.speak(text, {
        language: this.getLanguageCode(language),
        rate: adjustedRate,
        pitch: adjustedPitch,
        onStart: () => console.log('Speech started'),
        onDone: () => console.log('Speech completed'),
        onError: (error) => console.error('Speech error:', error)
      });

    } catch (error) {
      console.error('Text-to-speech error:', error);
      throw error;
    }
  }

  /**
   * Real-time language detection
   */
  static async detectLanguage(text: string): Promise<LanguageDetectionResult> {
    try {
      // Implement language detection using patterns and keywords
      const detectionResult = await this.analyzeTextLanguage(text);
      
      return {
        detectedLanguage: detectionResult.primaryLanguage,
        confidence: detectionResult.confidence,
        alternativeLanguages: detectionResult.alternatives
      };

    } catch (error) {
      console.error('Language detection error:', error);
      return {
        detectedLanguage: 'en',
        confidence: 0.5,
        alternativeLanguages: []
      };
    }
  }

  /**
   * Advanced translation with context awareness
   */
  static async translateText(
    text: string,
    targetLanguage: string,
    options: {
      sourceLanguage?: string;
      context?: string;
      domain?: 'municipal' | 'technical' | 'general';
    } = {}
  ): Promise<TranslationResult> {
    const {
      sourceLanguage,
      context,
      domain = 'municipal'
    } = options;

    try {
      // Detect source language if not provided
      let sourceLang = sourceLanguage;
      if (!sourceLang) {
        const detection = await this.detectLanguage(text);
        sourceLang = detection.detectedLanguage;
      }

      // Use domain-specific translation models
      const translationResult = await this.performTranslation(
        text,
        sourceLang!,
        targetLanguage,
        domain,
        context
      );

      return {
        originalText: text,
        translatedText: translationResult.translation,
        sourceLanguage: sourceLang!,
        targetLanguage,
        confidence: translationResult.confidence,
        alternativeTranslations: translationResult.alternatives
      };

    } catch (error) {
      console.error('Translation error:', error);
      throw error;
    }
  }

  /**
   * Get localized string with fallback
   */
  static getLocalizedString(key: string, language?: string): string {
    const lang = language || this.currentLanguage;
    const languageConfig = this.SUPPORTED_LANGUAGES.find(l => l.code === lang);
    
    if (languageConfig?.localizedStrings[key]) {
      return languageConfig.localizedStrings[key];
    }

    // Fallback to English
    const englishConfig = this.SUPPORTED_LANGUAGES.find(l => l.code === 'en');
    return englishConfig?.localizedStrings[key] || key;
  }

  /**
   * Voice-guided navigation for accessibility
   */
  static async startVoiceNavigation(): Promise<void> {
    if (!this.accessibilityFeatures.voiceNavigation) return;

    try {
      await this.speakText(
        this.getLocalizedString('navigation.welcome'),
        { emotion: 'happy' }
      );

      // Implement voice command recognition
      const commands = await this.getVoiceCommands();
      await this.speakText(
        `Available commands: ${commands.join(', ')}`,
        { rate: 0.9 }
      );

    } catch (error) {
      console.error('Voice navigation error:', error);
    }
  }

  /**
   * Accessibility features management
   */
  static async updateAccessibilityFeatures(features: Partial<AccessibilityFeatures>): Promise<void> {
    try {
      this.accessibilityFeatures = { ...this.accessibilityFeatures, ...features };
      await AsyncStorage.setItem('accessibility_features', JSON.stringify(this.accessibilityFeatures));

      // Apply accessibility changes
      if (features.textToSpeech !== undefined) {
        await this.configureTextToSpeech(features.textToSpeech);
      }

      if (features.speechToText !== undefined) {
        await this.configureSpeechToText(features.speechToText);
      }

    } catch (error) {
      console.error('Accessibility update error:', error);
    }
  }

  /**
   * Smart form auto-completion using voice
   */
  static async voiceFormFilling(
    formFields: string[],
    onFieldComplete: (field: string, value: string) => void
  ): Promise<void> {
    try {
      for (const field of formFields) {
        const fieldPrompt = this.getLocalizedString(`form.${field}.prompt`);
        await this.speakText(fieldPrompt);

        const voiceResult = await this.startVoiceInput({
          maxDuration: 30000,
          enableLanguageDetection: true
        });

        if (voiceResult.transcript && voiceResult.confidence > 0.7) {
          onFieldComplete(field, voiceResult.transcript);
          await this.speakText(
            this.getLocalizedString('form.field.confirmed'),
            { emotion: 'happy' }
          );
        } else {
          await this.speakText(
            this.getLocalizedString('form.field.retry'),
            { emotion: 'neutral' }
          );
        }
      }
    } catch (error) {
      console.error('Voice form filling error:', error);
    }
  }

  /**
   * Offline language support
   */
  static async downloadLanguagePack(languageCode: string): Promise<void> {
    try {
      const languageConfig = this.SUPPORTED_LANGUAGES.find(l => l.code === languageCode);
      if (!languageConfig) {
        throw new Error('Language not supported');
      }

      // Download and cache language resources
      await this.cacheLanguageResources(languageCode);
      
      // Update available offline languages
      const offlineLanguages = await AsyncStorage.getItem('offline_languages');
      const languages = offlineLanguages ? JSON.parse(offlineLanguages) : [];
      
      if (!languages.includes(languageCode)) {
        languages.push(languageCode);
        await AsyncStorage.setItem('offline_languages', JSON.stringify(languages));
      }

    } catch (error) {
      console.error('Language pack download error:', error);
      throw error;
    }
  }

  /**
   * Private helper methods
   */
  private static async initializeSpeechServices(): Promise<void> {
    try {
      // Initialize speech recognition and synthesis
      const isAvailable = await Speech.isSpeakingAsync();
      console.log('Speech services available:', !isAvailable);
    } catch (error) {
      console.warn('Speech services initialization warning:', error);
    }
  }

  private static async processAudioTranscription(
    audioUri: string,
    language: string
  ): Promise<{ transcript: string; confidence: number; alternatives: string[] }> {
    try {
      // In production, integrate with Google Speech-to-Text, Azure Speech, or similar
      // For demo, return simulated transcription
      const mockTranscripts = [
        'There is a large pothole on Main Street',
        'मुख्य सड़क पर एक बड़ा गड्ढा है',
        'রাস্তায় একটি বড় গর্ত আছে'
      ];

      const transcript = mockTranscripts[Math.floor(Math.random() * mockTranscripts.length)];
      
      return {
        transcript,
        confidence: 0.85 + Math.random() * 0.1,
        alternatives: mockTranscripts.filter(t => t !== transcript).slice(0, 2)
      };

    } catch (error) {
      console.error('Audio transcription error:', error);
      return {
        transcript: '',
        confidence: 0,
        alternatives: []
      };
    }
  }

  private static async analyzeTextLanguage(text: string): Promise<{
    primaryLanguage: string;
    confidence: number;
    alternatives: { language: string; confidence: number }[];
  }> {
    // Simple language detection based on character patterns
    const patterns = {
      hi: /[\u0900-\u097F]/,  // Devanagari
      bn: /[\u0980-\u09FF]/,  // Bengali
      te: /[\u0C00-\u0C7F]/,  // Telugu
      ta: /[\u0B80-\u0BFF]/,  // Tamil
      gu: /[\u0A80-\u0AFF]/,  // Gujarati
      en: /^[a-zA-Z0-9\s.,!?]+$/  // English (basic)
    };

    const scores: { [key: string]: number } = {};
    
    for (const [lang, pattern] of Object.entries(patterns)) {
      const matches = text.match(pattern);
      scores[lang] = matches ? matches.length / text.length : 0;
    }

    const sortedLanguages = Object.entries(scores)
      .sort(([,a], [,b]) => b - a)
      .map(([lang, score]) => ({ language: lang, confidence: score }));

    return {
      primaryLanguage: sortedLanguages[0]?.language || 'en',
      confidence: sortedLanguages[0]?.confidence || 0.5,
      alternatives: sortedLanguages.slice(1, 3)
    };
  }

  private static async performTranslation(
    text: string,
    sourceLang: string,
    targetLang: string,
    domain: string,
    context?: string
  ): Promise<{ translation: string; confidence: number; alternatives: string[] }> {
    try {
      // In production, integrate with Google Translate API, Azure Translator, etc.
      // For demo, return mock translation
      const mockTranslations: { [key: string]: string } = {
        'pothole': {
          'hi': 'गड्ढा',
          'bn': 'গর্ত',
          'te': 'గొయ্যি',
          'ta': 'குழি',
          'gu': 'ખાડો'
        }
      };

      // Simple keyword-based translation for demo
      let translation = text;
      if (mockTranslations[text.toLowerCase()]?.[targetLang]) {
        translation = mockTranslations[text.toLowerCase()][targetLang];
      }

      return {
        translation,
        confidence: 0.9,
        alternatives: [translation + ' (alt1)', translation + ' (alt2)']
      };

    } catch (error) {
      console.error('Translation processing error:', error);
      return {
        translation: text,
        confidence: 0.5,
        alternatives: []
      };
    }
  }

  private static getLanguageCode(language: string): string {
    const languageMap: { [key: string]: string } = {
      'en': 'en-US',
      'hi': 'hi-IN',
      'bn': 'bn-IN',
      'te': 'te-IN',
      'ta': 'ta-IN',
      'gu': 'gu-IN'
    };
    return languageMap[language] || 'en-US';
  }

  private static async getVoiceCommands(): Promise<string[]> {
    const language = this.currentLanguage;
    const commands = [
      this.getLocalizedString('command.submit', language),
      this.getLocalizedString('command.cancel', language),
      this.getLocalizedString('command.help', language),
      this.getLocalizedString('command.repeat', language)
    ];
    return commands.filter(cmd => cmd !== '');
  }

  private static async configureTextToSpeech(enabled: boolean): Promise<void> {
    // Configure TTS settings
    console.log('Text-to-speech configured:', enabled);
  }

  private static async configureSpeechToText(enabled: boolean): Promise<void> {
    // Configure STT settings
    console.log('Speech-to-text configured:', enabled);
  }

  private static async cacheLanguageResources(languageCode: string): Promise<void> {
    try {
      const languageConfig = this.SUPPORTED_LANGUAGES.find(l => l.code === languageCode);
      if (languageConfig) {
        await AsyncStorage.setItem(
          `language_${languageCode}`,
          JSON.stringify(languageConfig)
        );
      }
    } catch (error) {
      console.error('Language caching error:', error);
    }
  }

  /**
   * Public getters
   */
  static getCurrentLanguage(): string {
    return this.currentLanguage;
  }

  static getSupportedLanguages(): LanguageConfig[] {
    return this.SUPPORTED_LANGUAGES;
  }

  static getAccessibilityFeatures(): AccessibilityFeatures {
    return this.accessibilityFeatures;
  }

  static async setCurrentLanguage(languageCode: string): Promise<void> {
    if (this.SUPPORTED_LANGUAGES.find(l => l.code === languageCode)) {
      this.currentLanguage = languageCode;
      await AsyncStorage.setItem('user_language', languageCode);
    }
  }
}
