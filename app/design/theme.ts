/**
 * SevaTrack Design System
 * Professional, accessible, and consistent theming
 */

export const theme = {
  colors: {
    // Primary Brand Colors (Indian Flag Inspired)
    primary: {
      saffron: '#FF9933',
      white: '#FFFFFF',
      green: '#138808',
      navy: '#000080',
      blue: '#1A73E8',
      orange: '#FF9933',
    },
    
    // Semantic Colors
    semantic: {
      success: '#28A745',
      warning: '#FFC107',
      error: '#DC3545',
      info: '#17A2B8',
    },
    
    // Severity Colors
    severity: {
      low: '#28A745',
      medium: '#FF9933',
      high: '#DC3545',
      critical: '#8B0000',
    },
    
    // Neutral Colors
    neutral: {
      50: '#F8F9FA',
      100: '#F1F3F4',
      200: '#E8EAED',
      300: '#DADCE0',
      400: '#BDC1C6',
      500: '#9AA0A6',
      600: '#80868B',
      700: '#5F6368',
      800: '#3C4043',
      900: '#202124',
    },
    
    // Background Colors
    background: {
      primary: '#FFFFFF',
      secondary: '#F8F9FA',
      tertiary: '#F1F3F4',
      overlay: 'rgba(0, 0, 0, 0.5)',
    },
    
    // Text Colors
    text: {
      primary: '#202124',
      secondary: '#5F6368',
      tertiary: '#80868B',
      inverse: '#FFFFFF',
      link: '#1A73E8',
    },
    
    // Border Colors
    border: {
      light: '#E8EAED',
      medium: '#DADCE0',
      dark: '#BDC1C6',
    },
  },
  
  typography: {
    fontFamily: {
      regular: 'System',
      medium: 'System',
      bold: 'System',
    },
    
    fontSize: {
      xs: 12,
      sm: 14,
      base: 16,
      lg: 18,
      xl: 20,
      '2xl': 24,
      '3xl': 30,
      '4xl': 36,
    },
    
    lineHeight: {
      tight: 1.2,
      normal: 1.4,
      relaxed: 1.6,
    },
    
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
  },
  
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    '2xl': 48,
    '3xl': 64,
  },
  
  borderRadius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    '2xl': 24,
    full: 9999,
  },
  
  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 5,
    },
  },
  
  // Accessibility
  accessibility: {
    minTouchTarget: 44, // iOS HIG minimum
    focusColor: '#1A73E8',
    highContrastRatio: 4.5, // WCAG AA standard
  },
  
  // Animation
  animation: {
    duration: {
      fast: 150,
      normal: 300,
      slow: 500,
    },
    easing: {
      ease: 'ease',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    },
  },
};

export type Theme = typeof theme;

// Dark theme variant
export const darkTheme: Theme = {
  ...theme,
  colors: {
    ...theme.colors,
    background: {
      primary: '#121212',
      secondary: '#1E1E1E',
      tertiary: '#2D2D2D',
      overlay: 'rgba(255, 255, 255, 0.1)',
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#B3B3B3',
      tertiary: '#8C8C8C',
      inverse: '#000000',
      link: '#8AB4F8',
    },
    border: {
      light: '#3C3C3C',
      medium: '#4A4A4A',
      dark: '#5A5A5A',
    },
    neutral: {
      ...theme.colors.neutral,
      50: '#2D2D2D',
      100: '#3C3C3C',
      200: '#4A4A4A',
      300: '#5A5A5A',
      400: '#6A6A6A',
      500: '#7A7A7A',
      600: '#8A8A8A',
      700: '#9A9A9A',
      800: '#AAAAAA',
      900: '#BBBBBB',
    },
  },
};
