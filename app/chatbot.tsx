import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  RefreshControl,
  Modal,
  TouchableWithoutFeedback
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
// import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';

// Type for MaterialIcons names
type MaterialIconName = keyof typeof MaterialIcons.glyphMap;

// Screen dimensions available if needed
// import { Dimensions } from 'react-native';
// const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Jharkhand Government Color Scheme
const JharkhandTheme = {
  primary: '#1B4332',      // Deep Forest Green
  secondary: '#2D6A4F',    // Medium Green
  accent: '#40916C',       // Bright Green
  lightGreen: '#D8F3DC',
  gold: '#D4AF37',         // Government Gold
  white: '#FFFFFF',
  lightGray: '#F8F9FA',
  mediumGray: '#6C757D',
  darkGray: '#343A40',
  success: '#28A745',
  warning: '#FFC107',
  danger: '#DC3545',
  info: '#17A2B8',
  shadow: 'rgba(0, 0, 0, 0.15)', // Shadow color for elevation effects
};

// Language Types
type Language = 'english' | 'hindi' | 'santhali';

// Enhanced Message Type
type Message = { 
  id: string;
  sender: string; 
  text: string; 
  timestamp: Date;
  type?: 'text' | 'image' | 'action' | 'system' | 'suggestion';
  category?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  actions?: MessageAction[];
  isRead?: boolean;
};

type MessageAction = {
  id: string;
  label: string;
  action: string;
  icon?: MaterialIconName;
  color?: string;
};

type Attachment = {
  id: string;
  type: 'image' | 'document';
  uri: string;
  name: string;
};

// Language Translations
const translations = {
  english: {
    welcome: "Hello! I'm your SevaMitra Assistant for Jharkhand Civic Services. I can help you with:\n\n• Reporting civic issues\n• Checking complaint status\n• Emergency contacts\n• Government services information\n\nHow can I assist you today?",
    inputPlaceholder: "Type your issue or question...",
    typingIndicator: "SevaMitra is thinking...",
    reportIssue: "Report Issue",
    callDepartment: "Call Department",
    services: {
      road: "🛣️ **Road Issue Assistance**\n\nFor road problems in Jharkhand:\n\n1. **Take a clear photo** of the issue\n2. **Note exact location** (landmark, area name)\n3. **Describe the problem** in detail\n4. **Submit through the app**\n\n**Department**: Public Works Department (PWD)\n**Contact**: 1800-345-2468\n**Response Time**: Usually within 48 hours\n\nWould you like to report a road issue now?",
      water: "💧 **Water Supply Help**\n\nFor water-related issues:\n\n1. **Check if neighbors have same problem**\n2. **Note timing of water supply**\n3. **Take photos of dirty water** (if applicable)\n4. **Report through app**\n\n**Department**: Water Supply Department\n**Contact**: 1800-345-WATER\n**Emergency**: 24/7 helpline available\n\nI can help you file a water complaint.",
      electricity: "⚡ **Electricity Problems**\n\nFor power issues:\n\n1. **Check if problem is only in your house**\n2. **Note the duration of power cut**\n3. **Report through app or call directly**\n\n**Department**: Jharkhand Electricity Board\n**Contact**: 1800-345-POWER\n**Emergency**: 24/7 service available\n\nFor immediate assistance, would you like me to connect you?",
      emergency: "🚨 **Emergency Contacts**\n\n**Immediate Help**:\n• Police: 100\n• Fire: 101\n• Ambulance: 108\n• Disaster Management: 112\n\n**Department Emergencies**:\n• PWD: 1800-345-URGENT\n• Water: 1800-345-H2O\n• Electricity: 1800-345-POWER\n\n**Stay calm and provide clear location details when calling.**",
      default: "I understand you need help with a civic issue in Jharkhand. To assist you better, could you:\n\n1. **Describe the problem** in simple words\n2. **Share your location** or area name\n3. **Add photos** if possible (using the 📎 button)\n4. **Tell me how urgent** this issue is\n\nI'll connect you with the right department and guide you through the process."
    },
    tabs: {
      assistant: "Assistant",
      services: "Services",
      emergency: "Emergency"
    },
    welcomeTitle: "Welcome to Jharkhand SevaMitra",
    welcomeText: "Your digital assistant for all government services and civic issues in Jharkhand.",
    tips: {
      photo: "Upload photos of issues",
      voice: "Use voice input",
      assistance: "24/7 assistance"
    },
    sectionTitles: {
      quickServices: "Quick Services",
      commonIssues: "Common Issues",
      emergencyContacts: "Emergency Contacts",
      allDepartments: "All Department Contacts"
    },
    quickServices: [
      { id: '1', icon: 'report-problem' as MaterialIconName, title: 'Report Issue' },
      { id: '2', icon: 'track-changes' as MaterialIconName, title: 'Check Status' },
      { id: '3', icon: 'local-police' as MaterialIconName, title: 'Emergency' },
      { id: '4', icon: 'help' as MaterialIconName, title: 'Get Help' },
      { id: '5', icon: 'history' as MaterialIconName, title: 'Recent Reports' },
      { id: '6', icon: 'location-on' as MaterialIconName, title: 'Nearby Issues' },
    ],
    commonIssues: [
      'Potholes on main road',
      'Water supply problem',
      'Street light not working',
      'Garbage collection issue',
      'Drainage blockage',
      'Electricity power cut'
    ]
  },
  hindi: {
    welcome: "नमस्ते! मैं झारखंड नागरिक सेवाओं के लिए आपका सेवामित्र सहायक हूं। मैं आपकी सहायता कर सकता हूं:\n\n• नागरिक मुद्दों की रिपोर्टिंग\n• शिकायत स्थिति की जांच\n• आपातकालीन संपर्क\n• सरकारी सेवा जानकारी\n\nआज मैं आपकी कैसे मदद कर सकता हूं?",
    inputPlaceholder: "अपनी समस्या या प्रश्न टाइप करें...",
    typingIndicator: "सेवामित्र सोच रहा है...",
    reportIssue: "मुद्दा रिपोर्ट करें",
    callDepartment: "विभाग को कॉल करें",
    services: {
      road: "🛣️ **सड़क मुद्दा सहायता**\n\nझारखंड में सड़क समस्याओं के लिए:\n\n1. **मुद्दे की स्पष्ट तस्वीर लें**\n2. **सटीक स्थान नोट करें** (लैंडमार्क, क्षेत्र का नाम)\n3. **समस्या का विस्तार से वर्णन करें**\n4. **ऐप के माध्यम से सबमिट करें**\n\n**विभाग**: लोक निर्माण विभाग (PWD)\n**संपर्क**: 1800-345-2468\n**प्रतिक्रिया समय**: आमतौर पर 48 घंटे के भीतर\n\nक्या आप अभी सड़क मुद्दा रिपोर्ट करना चाहेंगे?",
      water: "💧 **जल आपूर्ति सहायता**\n\nजल संबंधित मुद्दों के लिए:\n\n1. **जांचें कि क्या पड़ोसियों को भी वही समस्या है**\n2. **जल आपूर्ति का समय नोट करें**\n3. **गंदे पानी की तस्वीरें लें** (यदि लागू हो)\n4. **ऐप के माध्यम से रिपोर्ट करें**\n\n**विभाग**: जल आपूर्ति विभाग\n**संपर्क**: 1800-345-WATER\n**आपातकाल**: 24/7 हेल्पलाइन उपलब्ध\n\nमैं आपकी जल शिकायत दर्ज करने में मदद कर सकता हूं।",
      electricity: "⚡ **बिजली समस्याएं**\n\nबिजली मुद्दों के लिए:\n\n1. **जांचें कि क्या समस्या केवल आपके घर में है**\n2. **बिजली कटौती की अवधि नोट करें**\n3. **ऐप के माध्यम से रिपोर्ट करें या सीधे कॉल करें**\n\n**विभाग**: झारखंड बिजली बोर्ड\n**संपर्क**: 1800-345-POWER\n**आपातकाल**: 24/7 सेवा उपलब्ध\n\nतत्काल सहायता के लिए, क्या आप चाहेंगे कि मैं आपको जोड़ूं?",
      emergency: "🚨 **आपातकालीन संपर्क**\n\n**तत्काल सहायता**:\n• पुलिस: 100\n• अग्निशमन: 101\n• एम्बुलेंस: 108\n• आपदा प्रबंधन: 112\n\n**विभाग आपातकाल**:\n• PWD: 1800-345-URGENT\n• जल: 1800-345-H2O\n• बिजली: 1800-345-POWER\n\n**कॉल करते समय शांत रहें और स्पष्ट स्थान विवरण प्रदान करें।**",
      default: "मैं समझता हूं कि आपको झारखंड में एक नागरिक मुद्दे में मदद चाहिए। बेहतर सहायता के लिए, क्या आप:\n\n1. **समस्या का वर्णन** सरल शब्दों में कर सकते हैं\n2. **अपना स्थान** या क्षेत्र का नाम साझा कर सकते हैं\n3. **यदि संभव हो तो तस्वीरें जोड़ सकते हैं** (📎 बटन का उपयोग करके)\n4. **बता सकते हैं कि यह मुद्दा कितना जरूरी है**\n\nमैं आपको सही विभाग से जोड़ूंगा और प्रक्रिया के माध्यम से मार्गदर्शन करूंगा।"
    },
    tabs: {
      assistant: "सहायक",
      services: "सेवाएं",
      emergency: "आपातकाल"
    },
    welcomeTitle: "झारखंड सेवामित्र में आपका स्वागत है",
    welcomeText: "झारखंड में सभी सरकारी सेवाओं और नागरिक मुद्दों के लिए आपका डिजिटल सहायक।",
    tips: {
      photo: "मुद्दों की तस्वीरें अपलोड करें",
      voice: "वॉइस इनपुट का उपयोग करें",
      assistance: "24/7 सहायता"
    },
    sectionTitles: {
      quickServices: "त्वरित सेवाएं",
      commonIssues: "सामान्य समस्याएं",
      emergencyContacts: "आपातकालीन संपर्क",
      allDepartments: "सभी विभाग संपर्क"
    },
    quickServices: [
      { id: '1', icon: 'report-problem' as MaterialIconName, title: 'मुद्दा रिपोर्ट करें' },
      { id: '2', icon: 'track-changes' as MaterialIconName, title: 'स्थिति जांचें' },
      { id: '3', icon: 'local-police' as MaterialIconName, title: 'आपातकाल' },
      { id: '4', icon: 'help' as MaterialIconName, title: 'सहायता प्राप्त करें' },
      { id: '5', icon: 'history' as MaterialIconName, title: 'हाल की रिपोर्ट' },
      { id: '6', icon: 'location-on' as MaterialIconName, title: 'आस-पास के मुद्दे' },
    ],
    commonIssues: [
      'मुख्य सड़क पर गड्ढे',
      'जल आपूर्ति समस्या',
      'स्ट्रीट लाइट काम नहीं कर रही',
      'कचरा संग्रह समस्या',
      'ड्रेनेज अवरोध',
      'बिजली कटौती'
    ]
  },
  santhali: {
    welcome: "जोहार! मां झारखंड नागरिक सेवा लेई तोर सेवामित्र सहायक मेना। मां तोर सहायता करी सकना:\n\n• नागरिक मुद्दा रिपोर्टिंग\n• शिकायत स्थिति जांच\n• आपातकालीन संपर्क\n• सरकारी सेवा जानकारी\n\nमां अखन तोर कीरेन सहायता करी सकना?",
    inputPlaceholder: "तोर समस्या या प्रश्न टाइप कर...",
    typingIndicator: "सेवामित्र सोच रही से...",
    reportIssue: "मुद्दा रिपोर्ट कर",
    callDepartment: "विभाग कॉल कर",
    services: {
      road: "🛣️ **सड़क मुद्दा सहायता**\n\nझारखंडे सड़क समस्यालेई:\n\n1. **मुद्दाक साफ़ तस्वीर ले**\n2. **सटीक स्थान नोट कर** (लैंडमार्क, क्षेत्राक नाम)\n3. **समस्याक विस्तार से बताओ**\n4. **ऐप माध्यम से सबमिट कर**\n\n**विभाग**: लोक निर्माण विभाग (PWD)\n**संपर्क**: 1800-345-2468\n**प्रतिक्रिया समय**: आमतौर पर 48 घंटा भीतर\n\nतोर अखन सड़क मुद्दा रिपोर्ट करना चाहना?",
      water: "💧 **जल आपूर्ति सहायता**\n\nजल संबंधित मुद्दालेई:\n\n1. **जांच कि पड़ोसीलेई सेहो से समस्या से**\n2. **जल आपूर्तिक समय नोट कर**\n3. **गंदे पानीक तस्वीर ले** (यदि लागू हो)\n4. **ऐप माध्यम से रिपोर्ट कर**\n\n**विभाग**: जल आपूर्ति विभाग\n**संपर्क**: 1800-345-WATER\n**आपातकाल**: 24/7 हेल्पलाइन उपलब्ध\n\nमां तोर जल शिकायत दर्ज करने मदद करी सकना।",
      electricity: "⚡ **बिजली समस्याएं**\n\nबिजली मुद्दालेई:\n\n1. **जांच कि समस्या केवल तोर घरे से**\n2. **बिजली कटौतीक अवधि नोट कर**\n3. **ऐप माध्यम से रिपोर्ट कर या सीधे कॉल कर**\n\n**विभाग**: झारखंड बिजली बोर्ड\n**संपर्क**: 1800-345-POWER\n**आपातकाल**: 24/7 सेवा उपलब्ध\n\nतत्काल सहायता लेई, तोर चाहना मां तोर जोड़ू?",
      emergency: "🚨 **आपातकालीन संपर्क**\n\n**तत्काल सहायता**:\n• पुलिस: 100\n• अग्निशमन: 101\n• एम्बुलेंस: 108\n• आपदा प्रबंधन: 112\n\n**विभाग आपातकाल**:\n• PWD: 1800-345-URGENT\n• जल: 1800-345-H2O\n• बिजली: 1800-345-POWER\n\n**कॉल करते समय शांत रहो आरो स्पष्ट स्थान विवरण देवो।**",
      default: "मां बुझना तोर झारखंडे नागरिक मुद्दे मदद चाहना। बेहतर सहायता लेई, तोर:\n\n1. **समस्याक बर्णन** सरल शब्दों मे करी सकना\n2. **तोर स्थान** या क्षेत्राक नाम साझा करी सकना\n3. **यदि संभव हो तो तस्वीर जोड़ी सकना** (📎 बटन उपयोग करके)\n4. **बता सकना ए मुद्दा कितना जरूरी से**\n\nमां तोर सही विभाग से जोड़ूंगा आरो प्रक्रिया माध्यम से मार्गदर्शन करूंगा।"
    },
    tabs: {
      assistant: "सहायक",
      services: "सेवा",
      emergency: "आपातकाल"
    },
    welcomeTitle: "झारखंड सेवामित्र में तोर स्वागत से",
    welcomeText: "झारखंडे सब सरकारी सेवा आरो नागरिक मुद्दालेई तोर डिजिटल सहायक।",
    tips: {
      photo: "मुद्दाक तस्वीर अपलोड कर",
      voice: "आवाज इनपुट उपयोग कर",
      assistance: "24/7 सहायता"
    },
    sectionTitles: {
      quickServices: "त्वरित सेवा",
      commonIssues: "सामान्य समस्या",
      emergencyContacts: "आपातकालीन संपर्क",
      allDepartments: "सब विभाग संपर्क"
    },
    quickServices: [
      { id: '1', icon: 'report-problem' as MaterialIconName, title: 'मुद्दा रिपोर्ट कर' },
      { id: '2', icon: 'track-changes' as MaterialIconName, title: 'स्थिति जांच' },
      { id: '3', icon: 'local-police' as MaterialIconName, title: 'आपातकाल' },
      { id: '4', icon: 'help' as MaterialIconName, title: 'सहायता ले' },
      { id: '5', icon: 'history' as MaterialIconName, title: 'हाल रिपोर्ट' },
      { id: '6', icon: 'location-on' as MaterialIconName, title: 'आसपास मुद्दा' },
    ],
    commonIssues: [
      'मुख्य सड़के गड्ढा',
      'जल आपूर्ति समस्या',
      'स्ट्रीट लाइट काम ना कर',
      'कचरा संग्रह समस्या',
      'ड्रेनेज अवरोध',
      'बिजली कटौती'
    ]
  }
};

// AI Services - Available for future enhancements (currently unused)
/*
const aiServices = {
  analyzeSentiment: (text: string) => {
    const positiveWords = ['good', 'great', 'excellent', 'thank', 'helpful', 'happy', 'satisfied'];
    const negativeWords = ['bad', 'problem', 'issue', 'not working', 'broken', 'frustrated', 'angry'];
    const urgentWords = ['urgent', 'emergency', 'immediate', 'asap', 'help', 'now'];
    
    const words = text.toLowerCase().split(/\s+/);
    let positiveScore = 0;
    let negativeScore = 0;
    let urgencyScore = 0;
    
    words.forEach(word => {
      if (positiveWords.includes(word)) positiveScore++;
      if (negativeWords.includes(word)) negativeScore++;
      if (urgentWords.includes(word)) urgencyScore++;
    });
    
    let sentiment = 'neutral';
    let urgency = 'normal';
    
    if (positiveScore > negativeScore) sentiment = 'positive';
    else if (negativeScore > positiveScore) sentiment = 'negative';
    
    if (urgencyScore > 0) urgency = 'high';
    
    return { sentiment, urgency };
  },

  identifyServices: (text: string) => {
    const serviceCategories = {
      'Road Issues': ['road', 'pothole', 'repair', 'maintenance', 'crack', 'damage'],
      'Water Supply': ['water', 'supply', 'leak', 'shortage', 'tap', 'pipe'],
      'Street Lights': ['street', 'light', 'lamp', 'lighting', 'bulb', 'dark'],
      'Garbage Collection': ['garbage', 'waste', 'cleaning', 'sanitation', 'trash', 'dump'],
      'Drainage Issues': ['drainage', 'sewer', 'overflow', 'block', 'flood', 'water logging'],
      'Public Safety': ['safety', 'crime', 'security', 'police', 'emergency'],
      'Health Services': ['health', 'hospital', 'medical', 'doctor', 'clinic', 'ambulance'],
    };
    
    const identifiedServices: any[] = [];
    const lowerText = text.toLowerCase();
    
    Object.entries(serviceCategories).forEach(([service, keywords]) => {
      const matches = keywords.filter(keyword => lowerText.includes(keyword));
      if (matches.length > 0) {
        identifiedServices.push({
          service,
          confidence: matches.length / keywords.length,
          matchedKeywords: matches
        });
      }
    });
    
    return identifiedServices.sort((a, b) => b.confidence - a.confidence);
  },
};
*/

export default function JharkhandCivicAssistant() {
  // Core State
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  
  // Features State
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<Attachment[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'services' | 'help'>('chat');
  
  // Language State
  const [currentLanguage, setCurrentLanguage] = useState<Language>('english');
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  
  // UI State
  const [refreshing, setRefreshing] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  
  // Refs
  const scrollRef = useRef<ScrollView>(null);
  const timeoutRefs = useRef<NodeJS.Timeout[]>([]);
  // const insets = useSafeAreaInsets(); // Available if needed for safe area handling
  // Import: import { useSafeAreaInsets } from 'react-native-safe-area-context';

  // Initialize chatbot
  useEffect(() => {
    loadLanguagePreference();
  }, []); // Load language preference only once on mount

  // Cleanup effect to prevent memory leaks
  useEffect(() => {
    return () => {
      // Clear all timeouts on component unmount
      timeoutRefs.current.forEach(timeout => clearTimeout(timeout));
      timeoutRefs.current = [];
      
      // Stop any ongoing recording
      if (recording) {
        recording.stopAndUnloadAsync().catch(console.error);
      }
    };
  }, [recording]);

  // Start welcome sequence
  const startWelcomeSequence = useCallback(() => {
    const timeoutId = setTimeout(() => {
      const welcomeMsg: Message = {
        id: Date.now().toString(),
        sender: "SevaMitra",
        text: translations[currentLanguage].welcome,
        timestamp: new Date(),
        type: 'system'
      };
      setMessages([welcomeMsg]);
      setShowWelcome(true);
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [currentLanguage]);

  // Start welcome sequence when language changes
  useEffect(() => {
    if (currentLanguage) {
      const cleanup = startWelcomeSequence();
      return cleanup;
    }
  }, [currentLanguage, startWelcomeSequence]);

  // Load language preference from storage
  const loadLanguagePreference = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem('selectedLanguage');
      if (savedLanguage && ['english', 'hindi', 'santhali'].includes(savedLanguage)) {
        setCurrentLanguage(savedLanguage as Language);
      }
    } catch (error) {
      console.error('Error loading language preference:', error);
      // Fallback to default language
      setCurrentLanguage('english');
    }
  };

  // Save language preference to storage
  const saveLanguagePreference = async (language: Language) => {
    try {
      await AsyncStorage.setItem('selectedLanguage', language);
      setCurrentLanguage(language);
      setShowLanguageModal(false);
      
      // Update welcome message in the new language
      setMessages([]);
      startWelcomeSequence();
    } catch (error) {
      console.error('Error saving language preference:', error);
      Alert.alert('Error', 'Failed to save language preference. Please try again.');
    }
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      const timeoutId = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
      
      return () => clearTimeout(timeoutId);
    }
  }, [messages]);

  // Enhanced response system for Jharkhand civic issues
  const getEnhancedResponse = (userInput: string): string => {
    const input = userInput.toLowerCase();
    // AI services for future enhancement - currently using keyword matching
    // const services = aiServices.identifyServices(input);
    // const sentiment = aiServices.analyzeSentiment(input);
    
    // Road Issues
    if (input.includes('road') || input.includes('pothole') || input.includes('maintenance')) {
      return translations[currentLanguage].services.road;
    }
    
    // Water Supply
    if (input.includes('water') || input.includes('supply') || input.includes('tap')) {
      return translations[currentLanguage].services.water;
    }
    
    // Electricity Issues
    if (input.includes('light') || input.includes('electricity') || input.includes('power')) {
      return translations[currentLanguage].services.electricity;
    }
    
    // Emergency Services
    if (input.includes('emergency') || input.includes('urgent') || input.includes('help')) {
      return translations[currentLanguage].services.emergency;
    }
    
    // Default response
    return translations[currentLanguage].services.default;
  };

  // Send message function
  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: "You",
      text: input.trim(),
      timestamp: new Date(),
      type: 'text',
      isRead: true
    };

    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    setShowWelcome(false);

    // Simulate AI thinking time
    const timeoutId = setTimeout(async () => {
      try {
        const botResponse = getEnhancedResponse(userMsg.text);
        
        const botMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: "SevaMitra",
          text: botResponse,
          timestamp: new Date(),
          type: 'text',
          actions: [
            {
              id: 'call_department',
              label: translations[currentLanguage].callDepartment,
              action: 'call',
              icon: 'phone' as MaterialIconName,
              color: JharkhandTheme.primary
            },
            {
              id: 'report_issue',
              label: translations[currentLanguage].reportIssue,
              action: 'report',
              icon: 'add' as MaterialIconName,
              color: JharkhandTheme.success
            }
          ]
        };

        setIsTyping(false);
        setMessages(prev => [...prev, botMsg]);

        // Speak response if voice enabled
        if (voiceEnabled) {
          try {
            await Speech.speak(botResponse.replace(/[🛣️💧⚡🚨📞📝]/g, ''), {
              language: currentLanguage === 'hindi' ? 'hi-IN' : 'en-US',
              rate: 0.9
            });
          } catch (speechError) {
            console.error('Speech synthesis error:', speechError);
          }
        }

        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (error) {
        console.error('Error in sendMessage:', error);
        setIsTyping(false);
        Alert.alert('Error', 'Failed to send message. Please try again.');
      }
    }, 1500);

    // Store timeout ID for cleanup if needed
    return () => clearTimeout(timeoutId);
  };

  // Voice recording functions
  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow microphone access for voice input');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(recording);
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', 'Cannot start voice recording');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);
      await recording.stopAndUnloadAsync();
      
      // For demo purposes, we'll set a sample text
      setInput('I want to report a pothole on the main road');
      setRecording(null);
    } catch (error) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', 'Failed to stop voice recording. Please try again.');
    } finally {
      setRecording(null);
      setIsRecording(false);
    }
  };

  // File attachment functions
  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow photo library access');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const image = result.assets[0];
        setAttachedFiles(prev => [...prev, {
          id: Date.now().toString(),
          name: `photo_${Date.now()}.jpg`,
          uri: image.uri,
          type: 'image'
        }]);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        
        // Simulate image analysis
        setIsTyping(true);
        const timeoutId = setTimeout(() => {
          setIsTyping(false);
          setMessages(prev => [...prev, {
            id: Date.now().toString(),
            sender: "SevaMitra",
            text: "📸 I've received your photo. This appears to be a road issue. I'll help you report this to the Public Works Department.",
            timestamp: new Date(),
            type: 'system'
          }]);
        }, 2000);
        
        // Store timeout for cleanup if component unmounts
        return () => clearTimeout(timeoutId);
      }
    } catch (error) {
      console.error('Error picking image:', error);
    }
  };

  const removeAttachment = (fileId: string) => {
    setAttachedFiles(prev => prev.filter(file => file.id !== fileId));
  };

  // Handle message actions
  const handleMessageAction = (action: MessageAction) => {
    switch (action.action) {
      case 'call':
        Alert.alert('Call Department', `Calling ${action.label}...`);
        break;
      case 'report':
        setInput('I want to report an issue');
        break;
    }
  };

  // Render message bubble
  const renderMessage = (msg: Message) => {
    const isUser = msg.sender === "You";
    
    return (
      <View key={msg.id} style={[
        styles.messageContainer,
        isUser ? styles.userMessageContainer : styles.botMessageContainer
      ]}>
        {!isUser && (
          <View style={styles.avatar}>
            <MaterialIcons name="support-agent" size={24} color={JharkhandTheme.white} />
          </View>
        )}
        
        <View style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.botBubble
        ]}>
          <Text style={[
            styles.messageText,
            isUser ? styles.userMessageText : styles.botMessageText
          ]}>
            {msg.text}
          </Text>
          
          {msg.actions && msg.actions.length > 0 && (
            <View style={styles.actionsContainer}>
              {msg.actions.map(action => (
                <TouchableOpacity
                  key={action.id}
                  style={[styles.actionButton, { backgroundColor: action.color }]}
                  onPress={() => handleMessageAction(action)}
                >
                  <MaterialIcons name={action.icon || 'help'} size={16} color="white" />
                  <Text style={styles.actionText}>{action.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
        
        {isUser && (
          <View style={styles.userAvatar}>
            <MaterialIcons name="person" size={24} color={JharkhandTheme.white} />
          </View>
        )}
      </View>
    );
  };

  // Render typing indicator
  const renderTypingIndicator = () => {
    if (!isTyping) return null;
    
    return (
      <View style={styles.typingContainer}>
        <View style={styles.avatar}>
          <MaterialIcons name="support-agent" size={24} color={JharkhandTheme.white} />
        </View>
        <View style={styles.typingBubble}>
          <View style={styles.typingDots}>
            <View style={styles.typingDot} />
            <View style={styles.typingDot} />
            <View style={styles.typingDot} />
          </View>
          <Text style={styles.typingText}>{translations[currentLanguage].typingIndicator}</Text>
        </View>
      </View>
    );
  };

  // Language selection modal
  const renderLanguageModal = () => (
    <Modal
      visible={showLanguageModal}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowLanguageModal(false)}
    >
      <TouchableWithoutFeedback onPress={() => setShowLanguageModal(false)}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.languageModal}>
              <Text style={styles.modalTitle}>Select Language</Text>
              <View style={styles.languageOptions}>
                <TouchableOpacity 
                  style={[
                    styles.languageOption,
                    currentLanguage === 'english' && styles.selectedLanguageOption
                  ]}
                  onPress={() => saveLanguagePreference('english')}
                >
                  <Text style={[
                    styles.languageOptionText,
                    currentLanguage === 'english' && styles.selectedLanguageOptionText
                  ]}>English</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[
                    styles.languageOption,
                    currentLanguage === 'hindi' && styles.selectedLanguageOption
                  ]}
                  onPress={() => saveLanguagePreference('hindi')}
                >
                  <Text style={[
                    styles.languageOptionText,
                    currentLanguage === 'hindi' && styles.selectedLanguageOptionText
                  ]}>हिंदी (Hindi)</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[
                    styles.languageOption,
                    currentLanguage === 'santhali' && styles.selectedLanguageOption
                  ]}
                  onPress={() => saveLanguagePreference('santhali')}
                >
                  <Text style={[
                    styles.languageOptionText,
                    currentLanguage === 'santhali' && styles.selectedLanguageOptionText
                  ]}>संथाली (Santhali)</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  // Quick services for the services tab
  const quickServices = translations[currentLanguage].quickServices.map(service => ({
    ...service,
    color: JharkhandTheme.primary // You can customize colors per service if needed
  }));

  // Department contacts for the help tab
  const departmentContacts = [
    { name: 'Public Works Dept', number: '1800-345-2468', icon: 'construction' },
    { name: 'Water Supply Dept', number: '1800-345-WATER', icon: 'water' },
    { name: 'Electricity Board', number: '1800-345-POWER', icon: 'flash-on' },
    { name: 'Municipal Corporation', number: '1800-345-MUNI', icon: 'apartment' },
    { name: 'Emergency Police', number: '100', icon: 'local-police' },
    { name: 'Fire Department', number: '101', icon: 'fire-truck' },
    { name: 'Ambulance', number: '108', icon: 'local-hospital' },
    { name: 'Disaster Management', number: '112', icon: 'warning' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={JharkhandTheme.primary} barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient
        colors={[JharkhandTheme.primary, JharkhandTheme.secondary]}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            <View style={styles.logo}>
              <MaterialIcons name="account-balance" size={28} color={JharkhandTheme.gold} />
            </View>
            <View>
              <Text style={styles.headerTitle}>Jharkhand SevaMitra</Text>
              <Text style={styles.headerSubtitle}>Civic Assistance Portal</Text>
            </View>
          </View>
          
          <View style={styles.headerRight}>
            <TouchableOpacity onPress={() => setVoiceEnabled(!voiceEnabled)} style={styles.headerButton}>
              <MaterialIcons 
                name={voiceEnabled ? "volume-up" : "volume-off"} 
                size={24} 
                color={JharkhandTheme.white} 
              />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={() => setShowLanguageModal(true)} style={styles.headerButton}>
              <MaterialIcons 
                name="language" 
                size={24} 
                color={JharkhandTheme.white} 
              />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* Language Selection Modal */}
      {renderLanguageModal()}

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'chat' && styles.activeTab]}
          onPress={() => setActiveTab('chat')}
        >
          <MaterialIcons 
            name="chat" 
            size={20} 
            color={activeTab === 'chat' ? JharkhandTheme.primary : JharkhandTheme.mediumGray} 
          />
          <Text style={[styles.tabText, activeTab === 'chat' && styles.activeTabText]}>
            {translations[currentLanguage].tabs.assistant}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'services' && styles.activeTab]}
          onPress={() => setActiveTab('services')}
        >
          <MaterialIcons 
            name="dashboard" 
            size={20} 
            color={activeTab === 'services' ? JharkhandTheme.primary : JharkhandTheme.mediumGray} 
          />
          <Text style={[styles.tabText, activeTab === 'services' && styles.activeTabText]}>
            {translations[currentLanguage].tabs.services}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'help' && styles.activeTab]}
          onPress={() => setActiveTab('help')}
        >
          <MaterialIcons 
            name="help" 
            size={20} 
            color={activeTab === 'help' ? JharkhandTheme.primary : JharkhandTheme.mediumGray} 
          />
          <Text style={[styles.tabText, activeTab === 'help' && styles.activeTabText]}>
            {translations[currentLanguage].tabs.emergency}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {activeTab === 'chat' && (
          <>
            <ScrollView
              ref={scrollRef}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    setTimeout(() => setRefreshing(false), 1000);
                  }}
                  colors={[JharkhandTheme.primary]}
                />
              }
            >
              {showWelcome && (
                <View style={styles.welcomeContainer}>
                  <View style={styles.welcomeCard}>
                    <MaterialIcons name="support-agent" size={48} color={JharkhandTheme.primary} />
                    <Text style={styles.welcomeTitle}>{translations[currentLanguage].welcomeTitle}</Text>
                    <Text style={styles.welcomeText}>
                      {translations[currentLanguage].welcomeText}
                    </Text>
                    
                    <View style={styles.welcomeTips}>
                      <View style={styles.tip}>
                        <MaterialIcons name="photo-camera" size={20} color={JharkhandTheme.success} />
                        <Text style={styles.tipText}>{translations[currentLanguage].tips.photo}</Text>
                      </View>
                      <View style={styles.tip}>
                        <MaterialIcons name="record-voice-over" size={20} color={JharkhandTheme.info} />
                        <Text style={styles.tipText}>{translations[currentLanguage].tips.voice}</Text>
                      </View>
                      <View style={styles.tip}>
                        <MaterialIcons name="access-time" size={20} color={JharkhandTheme.warning} />
                        <Text style={styles.tipText}>{translations[currentLanguage].tips.assistance}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}
              
              {messages.map(renderMessage)}
              {renderTypingIndicator()}
            </ScrollView>

            {/* Attachments Bar */}
            {attachedFiles.length > 0 && (
              <ScrollView 
                horizontal 
                style={styles.attachmentsBar}
                showsHorizontalScrollIndicator={false}
              >
                {attachedFiles.map(file => (
                  <View key={file.id} style={styles.attachmentItem}>
                    <MaterialIcons 
                      name={file.type === 'image' ? 'image' : 'description'} 
                      size={16} 
                      color={JharkhandTheme.primary} 
                    />
                    <Text style={styles.attachmentText} numberOfLines={1}>
                      {file.name}
                    </Text>
                    <TouchableOpacity onPress={() => removeAttachment(file.id)}>
                      <MaterialIcons name="close" size={16} color={JharkhandTheme.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Input Area */}
            <KeyboardAvoidingView 
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.inputContainer}
            >
              <View style={styles.inputWrapper}>
                <TouchableOpacity 
                  style={styles.attachButton}
                  onPress={pickImage}
                >
                  <MaterialIcons name="attach-file" size={24} color={JharkhandTheme.mediumGray} />
                </TouchableOpacity>
                
                <TextInput
                  style={styles.textInput}
                  value={input}
                  onChangeText={setInput}
                  placeholder={translations[currentLanguage].inputPlaceholder}
                  placeholderTextColor={JharkhandTheme.mediumGray}
                  multiline
                  maxLength={500}
                />
                
                <TouchableOpacity 
                  style={styles.voiceButton}
                  onPress={isRecording ? stopRecording : startRecording}
                >
                  {isRecording ? (
                    <MaterialIcons name="stop" size={24} color={JharkhandTheme.danger} />
                  ) : (
                    <MaterialIcons name="mic" size={24} color={JharkhandTheme.mediumGray} />
                  )}
                </TouchableOpacity>
              </View>
              
              <TouchableOpacity
                style={[styles.sendButton, !input.trim() && styles.sendButtonDisabled]}
                onPress={sendMessage}
                disabled={!input.trim()}
              >
                <MaterialIcons name="send" size={24} color={JharkhandTheme.white} />
              </TouchableOpacity>
            </KeyboardAvoidingView>
          </>
        )}

        {activeTab === 'services' && (
          <ScrollView style={styles.servicesContainer}>
            <Text style={styles.sectionTitle}>{translations[currentLanguage].sectionTitles.quickServices}</Text>
            <View style={styles.servicesGrid}>
              {quickServices.map(service => (
                <TouchableOpacity
                  key={service.id}
                  style={styles.serviceCard}
                  onPress={() => {
                    setActiveTab('chat');
                    setInput(service.title);
                  }}
                >
                  <LinearGradient
                    colors={[service.color, service.color + 'DD']}
                    style={styles.serviceIcon}
                  >
                    <MaterialIcons name={service.icon} size={24} color={JharkhandTheme.white} />
                  </LinearGradient>
                  <Text style={styles.serviceTitle}>{service.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
            
            <Text style={styles.sectionTitle}>{translations[currentLanguage].sectionTitles.commonIssues}</Text>
            <View style={styles.issuesList}>
              {translations[currentLanguage].commonIssues.map((issue, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.issueItem}
                  onPress={() => {
                    setActiveTab('chat');
                    setInput(issue);
                  }}
                >
                  <MaterialIcons name="info" size={20} color={JharkhandTheme.primary} />
                  <Text style={styles.issueText}>{issue}</Text>
                  <MaterialIcons name="chevron-right" size={20} color={JharkhandTheme.mediumGray} />
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {activeTab === 'help' && (
          <ScrollView style={styles.helpContainer}>
            <Text style={styles.sectionTitle}>{translations[currentLanguage].sectionTitles.emergencyContacts}</Text>
            <View style={styles.emergencyGrid}>
              {departmentContacts.slice(0, 4).map(contact => (
                <TouchableOpacity
                  key={contact.number}
                  style={styles.emergencyCard}
                  onPress={() => Alert.alert(`Call ${contact.name}`, `Calling ${contact.number}`)}
                >
                  <View style={styles.emergencyIcon}>
                    <MaterialIcons name={contact.icon as MaterialIconName} size={24} color={JharkhandTheme.white} />
                  </View>
                  <Text style={styles.emergencyName}>{contact.name}</Text>
                  <Text style={styles.emergencyNumber}>{contact.number}</Text>
                </TouchableOpacity>
              ))}
            </View>
            
            <Text style={styles.sectionTitle}>{translations[currentLanguage].sectionTitles.allDepartments}</Text>
            <View style={styles.contactsList}>
              {departmentContacts.map(contact => (
                <TouchableOpacity
                  key={contact.number}
                  style={styles.contactItem}
                  onPress={() => Alert.alert(`Call ${contact.name}`, `Calling ${contact.number}`)}
                >
                  <View style={styles.contactInfo}>
                    <MaterialIcons name={contact.icon as MaterialIconName} size={20} color={JharkhandTheme.primary} />
                    <Text style={styles.contactName}>{contact.name}</Text>
                  </View>
                  <Text style={styles.contactNumber}>{contact.number}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: JharkhandTheme.lightGray,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 15,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: 4,
    marginLeft: 12,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: JharkhandTheme.white + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: JharkhandTheme.white,
  },
  headerSubtitle: {
    fontSize: 12,
    color: JharkhandTheme.white + 'CC',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: JharkhandTheme.white,
    borderBottomWidth: 1,
    borderBottomColor: JharkhandTheme.lightGray,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 5,
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: JharkhandTheme.primary,
  },
  tabText: {
    fontSize: 12,
    color: JharkhandTheme.mediumGray,
    marginLeft: 5,
  },
  activeTabText: {
    color: JharkhandTheme.primary,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 80,
  },
  welcomeContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeCard: {
    backgroundColor: JharkhandTheme.white,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
    elevation: 3,
    shadowColor: JharkhandTheme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: JharkhandTheme.primary,
    marginTop: 10,
    marginBottom: 5,
    textAlign: 'center',
  },
  welcomeText: {
    fontSize: 14,
    color: JharkhandTheme.darkGray,
    textAlign: 'center',
    marginBottom: 15,
    lineHeight: 20,
  },
  welcomeTips: {
    width: '100%',
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
  },
  tipText: {
    fontSize: 14,
    color: JharkhandTheme.darkGray,
    marginLeft: 10,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 8,
  },
  userMessageContainer: {
    justifyContent: 'flex-end',
  },
  botMessageContainer: {
    justifyContent: 'flex-start',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: JharkhandTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: JharkhandTheme.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
  },
  userBubble: {
    backgroundColor: JharkhandTheme.lightGreen,
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: JharkhandTheme.white,
    borderBottomLeftRadius: 4,
    elevation: 2,
    shadowColor: JharkhandTheme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userMessageText: {
    color: JharkhandTheme.darkGray,
  },
  botMessageText: {
    color: JharkhandTheme.darkGray,
  },
  actionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    gap: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  actionText: {
    color: JharkhandTheme.white,
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 8,
  },
  typingBubble: {
    backgroundColor: JharkhandTheme.white,
    padding: 12,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    elevation: 2,
    shadowColor: JharkhandTheme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  typingDots: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: JharkhandTheme.primary,
    marginHorizontal: 2,
  },
  typingText: {
    fontSize: 12,
    color: JharkhandTheme.mediumGray,
    fontStyle: 'italic',
  },
  attachmentsBar: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: JharkhandTheme.white,
    borderTopWidth: 1,
    borderTopColor: JharkhandTheme.lightGray,
    maxHeight: 50,
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: JharkhandTheme.lightGray,
    padding: 8,
    borderRadius: 8,
    marginRight: 8,
    minWidth: 120,
  },
  attachmentText: {
    fontSize: 12,
    color: JharkhandTheme.darkGray,
    marginHorizontal: 6,
    flex: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
    backgroundColor: JharkhandTheme.white,
    borderTopWidth: 1,
    borderTopColor: JharkhandTheme.lightGray,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: JharkhandTheme.lightGray,
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    minHeight: 48,
  },
  attachButton: {
    padding: 4,
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: JharkhandTheme.darkGray,
    maxHeight: 100,
    padding: 0,
  },
  voiceButton: {
    padding: 4,
    marginLeft: 8,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: JharkhandTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: JharkhandTheme.mediumGray,
  },
  servicesContainer: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: JharkhandTheme.primary,
    marginBottom: 16,
    marginTop: 8,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  serviceCard: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: JharkhandTheme.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 2,
    shadowColor: JharkhandTheme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  serviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  serviceTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: JharkhandTheme.darkGray,
    textAlign: 'center',
  },
  issuesList: {
    backgroundColor: JharkhandTheme.white,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 24,
  },
  issueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: JharkhandTheme.lightGray,
  },
  issueText: {
    flex: 1,
    fontSize: 14,
    color: JharkhandTheme.darkGray,
    marginLeft: 12,
  },
  helpContainer: {
    flex: 1,
    padding: 16,
  },
  emergencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  emergencyCard: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: JharkhandTheme.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 2,
    shadowColor: JharkhandTheme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  emergencyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: JharkhandTheme.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emergencyName: {
    fontSize: 14,
    fontWeight: '500',
    color: JharkhandTheme.darkGray,
    textAlign: 'center',
    marginBottom: 4,
  },
  emergencyNumber: {
    fontSize: 12,
    color: JharkhandTheme.primary,
    fontWeight: 'bold',
  },
  contactsList: {
    backgroundColor: JharkhandTheme.white,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 24,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: JharkhandTheme.lightGray,
  },
  contactInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  contactName: {
    fontSize: 14,
    color: JharkhandTheme.darkGray,
    marginLeft: 12,
  },
  contactNumber: {
    fontSize: 14,
    color: JharkhandTheme.primary,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  languageModal: {
    backgroundColor: JharkhandTheme.white,
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: JharkhandTheme.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  languageOptions: {
    marginBottom: 16,
  },
  languageOption: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: JharkhandTheme.lightGray,
  },
  selectedLanguageOption: {
    backgroundColor: JharkhandTheme.lightGreen,
    borderColor: JharkhandTheme.primary,
  },
  languageOptionText: {
    fontSize: 16,
    color: JharkhandTheme.darkGray,
    textAlign: 'center',
  },
  selectedLanguageOptionText: {
    color: JharkhandTheme.primary,
    fontWeight: '500',
  },
});