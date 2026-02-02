import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Multilingual support for Indian languages
 * Supports Hindi, Bhojpuri, Urdu, Sanskrit, Bengali
 */

export interface Translation {
  [key: string]: string;
}

export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  rtl: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  { code: 'en', name: 'English', nativeName: 'English', rtl: false },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', rtl: false },
  { code: 'bho', name: 'Bhojpuri', nativeName: 'भोजपुरी', rtl: false },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', rtl: false },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', rtl: false },
];

const translations: { [lang: string]: Translation } = {
  en: {
    // App Navigation
    'nav.home': 'Home',
    'nav.report': 'Report Issue',
    'nav.myReports': 'My Reports',
    'nav.profile': 'Profile',
    
    // Home Screen
    'home.welcome': 'Welcome, Citizen!',
    'home.subtitle': 'Let\'s improve Jharkhand together.',
    'home.reportNew': 'Report New Issue',
    'home.myReports': 'My Reports',
    'home.liveReports': 'Live Reports from Jharkhand',
    
    // Report Form
    'report.addPhoto': 'Add Photo',
    'report.selectPhoto': 'Select Photo',
    'report.location': 'Location',
    'report.getLocation': 'Get Location',
    'report.autoDescribe': 'Auto Describe',
    'report.category': 'Category',
    'report.description': 'Description',
    'report.severity': 'Severity',
    'report.submit': 'Submit Report',
    'report.submitting': 'Submitting...',
    
    // Categories
    'category.pothole': 'Pothole',
    'category.waste': 'Waste',
    'category.streetlight': 'Streetlight',
    'category.water': 'Water Leak',
    'category.graffiti': 'Graffiti',
    
    // Severity
    'severity.low': 'LOW',
    'severity.medium': 'MEDIUM',
    'severity.high': 'HIGH',
    
    // Status
    'status.submitted': 'Submitted',
    'status.inProgress': 'In Progress',
    'status.resolved': 'Resolved',
    
    // Messages
    'message.success': 'Success',
    'message.error': 'Error',
    'message.reportSubmitted': 'Report submitted successfully!',
    'message.locationAcquired': 'Location Acquired',
    'message.autoDescribeSuccess': 'Details updated automatically',
    'message.permissionDenied': 'Permission Denied',
    'message.networkError': 'Network Error',
  },
  
  hi: {
    // App Navigation
    'nav.home': 'होम',
    'nav.report': 'समस्या रिपोर्ट करें',
    'nav.myReports': 'मेरी रिपोर्ट्स',
    'nav.profile': 'प्रोफाइल',
    
    // Home Screen
    'home.welcome': 'स्वागत है, नागरिक!',
    'home.subtitle': 'आइए मिलकर झारखंड को बेहतर बनाएं।',
    'home.reportNew': 'नई समस्या रिपोर्ट करें',
    'home.myReports': 'मेरी रिपोर्ट्स',
    'home.liveReports': 'झारखंड से लाइव रिपोर्ट्स',
    
    // Report Form
    'report.addPhoto': 'फोटो जोड़ें',
    'report.selectPhoto': 'फोटो चुनें',
    'report.location': 'स्थान',
    'report.getLocation': 'स्थान प्राप्त करें',
    'report.autoDescribe': 'स्वचालित विवरण',
    'report.category': 'श्रेणी',
    'report.description': 'विवरण',
    'report.severity': 'गंभीरता',
    'report.submit': 'रिपोर्ट जमा करें',
    'report.submitting': 'जमा कर रहे हैं...',
    
    // Categories
    'category.pothole': 'गड्ढा',
    'category.waste': 'कचरा',
    'category.streetlight': 'स्ट्रीट लाइट',
    'category.water': 'पानी का रिसाव',
    'category.graffiti': 'भित्तिचित्र',
    
    // Severity
    'severity.low': 'कम',
    'severity.medium': 'मध्यम',
    'severity.high': 'उच्च',
    
    // Status
    'status.submitted': 'जमा किया गया',
    'status.inProgress': 'प्रगति में',
    'status.resolved': 'हल हो गया',
    
    // Messages
    'message.success': 'सफलता',
    'message.error': 'त्रुटि',
    'message.reportSubmitted': 'रिपोर्ट सफलतापूर्वक जमा की गई!',
    'message.locationAcquired': 'स्थान प्राप्त हुआ',
    'message.autoDescribeSuccess': 'विवरण स्वचालित रूप से अपडेट हुआ',
    'message.permissionDenied': 'अनुमति अस्वीकृत',
    'message.networkError': 'नेटवर्क त्रुटि',
  },
  
  bho: {
    // App Navigation
    'nav.home': 'घर',
    'nav.report': 'समस्या के रिपोर्ट करीं',
    'nav.myReports': 'हमार रिपोर्ट सब',
    'nav.profile': 'प्रोफाइल',
    
    // Home Screen
    'home.welcome': 'स्वागत बा, नागरिक!',
    'home.subtitle': 'चलीं मिल के झारखंड के बेहतर बनाईं।',
    'home.reportNew': 'नया समस्या रिपोर्ट करीं',
    'home.myReports': 'हमार रिपोर्ट सब',
    'home.liveReports': 'झारखंड से लाइव रिपोर्ट सब',
    
    // Report Form
    'report.addPhoto': 'फोटो जोड़ीं',
    'report.selectPhoto': 'फोटो चुनीं',
    'report.location': 'जगह',
    'report.getLocation': 'जगह पता करीं',
    'report.autoDescribe': 'अपने आप विवरण',
    'report.category': 'किसिम',
    'report.description': 'विवरण',
    'report.severity': 'गंभीरता',
    'report.submit': 'रिपोर्ट जमा करीं',
    'report.submitting': 'जमा कइल जा रहल बा...',
  },
  
  ur: {
    // App Navigation
    'nav.home': 'گھر',
    'nav.report': 'مسئلہ رپورٹ کریں',
    'nav.myReports': 'میری رپورٹس',
    'nav.profile': 'پروفائل',
    
    // Home Screen
    'home.welcome': 'خوش آمدید، شہری!',
    'home.subtitle': 'آئیے مل کر جھارکھنڈ کو بہتر بنائیں۔',
    'home.reportNew': 'نیا مسئلہ رپورٹ کریں',
    'home.myReports': 'میری رپورٹس',
    'home.liveReports': 'جھارکھنڈ سے لائیو رپورٹس',
    
    // Report Form
    'report.addPhoto': 'تصویر شامل کریں',
    'report.selectPhoto': 'تصویر منتخب کریں',
    'report.location': 'مقام',
    'report.getLocation': 'مقام حاصل کریں',
    'report.autoDescribe': 'خودکار تفصیل',
    'report.category': 'قسم',
    'report.description': 'تفصیل',
    'report.severity': 'شدت',
    'report.submit': 'رپورٹ جمع کریں',
    'report.submitting': 'جمع کر رہے ہیں...',
  }
};

export class MultilingualService {
  private static currentLanguage: string = 'en';
  private static readonly STORAGE_KEY = '@sevatrack_language';

  /**
   * Initialize multilingual service
   */
  static async initialize(): Promise<void> {
    try {
      const savedLanguage = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (savedLanguage && this.isLanguageSupported(savedLanguage)) {
        this.currentLanguage = savedLanguage;
      }
    } catch (error) {
      console.error('Error initializing multilingual service:', error);
    }
  }

  /**
   * Set current language
   */
  static async setLanguage(languageCode: string): Promise<void> {
    if (!this.isLanguageSupported(languageCode)) {
      throw new Error(`Language ${languageCode} is not supported`);
    }

    this.currentLanguage = languageCode;
    await AsyncStorage.setItem(this.STORAGE_KEY, languageCode);
  }

  /**
   * Get current language
   */
  static getCurrentLanguage(): string {
    return this.currentLanguage;
  }

  /**
   * Get current language config
   */
  static getCurrentLanguageConfig(): LanguageConfig {
    return SUPPORTED_LANGUAGES.find(lang => lang.code === this.currentLanguage) || SUPPORTED_LANGUAGES[0];
  }

  /**
   * Translate a key
   */
  static translate(key: string, fallback?: string): string {
    const languageTranslations = translations[this.currentLanguage];
    
    if (languageTranslations && languageTranslations[key]) {
      return languageTranslations[key];
    }

    // Fallback to English
    if (this.currentLanguage !== 'en' && translations.en[key]) {
      return translations.en[key];
    }

    // Return fallback or key itself
    return fallback || key;
  }

  /**
   * Check if language is supported
   */
  static isLanguageSupported(languageCode: string): boolean {
    return SUPPORTED_LANGUAGES.some(lang => lang.code === languageCode);
  }

  /**
   * Get all supported languages
   */
  static getSupportedLanguages(): LanguageConfig[] {
    return SUPPORTED_LANGUAGES;
  }

  /**
   * Check if current language is RTL
   */
  static isRTL(): boolean {
    const config = this.getCurrentLanguageConfig();
    return config.rtl;
  }
}

// Convenience function for translations
export const t = (key: string, fallback?: string): string => {
  return MultilingualService.translate(key, fallback);
};
