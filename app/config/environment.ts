/**
 * Environment configuration for SevaTrack
 * Secure configuration management
 */

export interface AppConfig {
  apiBaseUrl: string;
  imageClassifierUrl: string;
  maxImageSize: number;
  supportedLanguages: string[];
  features: {
    offlineMode: boolean;
    pushNotifications: boolean;
    analytics: boolean;
  };
}

const development: AppConfig = {
  apiBaseUrl: 'http://192.168.29.219:3000/api',
  imageClassifierUrl: 'https://imageclassifier-wk4u.onrender.com',
  maxImageSize: 5 * 1024 * 1024, // 5MB
  supportedLanguages: ['en', 'hi', 'bho', 'ur'],
  features: {
    offlineMode: true,
    pushNotifications: false,
    analytics: false,
  },
};

const production: AppConfig = {
  apiBaseUrl: 'https://sevatrack-api.com/api',
  imageClassifierUrl: 'https://ai.sevatrack.com',
  maxImageSize: 10 * 1024 * 1024, // 10MB
  supportedLanguages: ['en', 'hi', 'bho', 'ur', 'sa', 'bn'],
  features: {
    offlineMode: true,
    pushNotifications: true,
    analytics: true,
  },
};

const getConfig = (): AppConfig => {
  const isDev = __DEV__ || process.env.NODE_ENV === 'development';
  return isDev ? development : production;
};

export const config = getConfig();

// Validation
if (!config.apiBaseUrl) {
  throw new Error('API_BASE_URL is required');
}

export default config;
