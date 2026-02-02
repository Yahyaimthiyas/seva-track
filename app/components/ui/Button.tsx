import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  AccessibilityRole,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../design/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  textStyle,
}) => {
  const buttonStyles = [
    styles.base,
    styles[variant],
    styles[size],
    fullWidth && styles.fullWidth,
    disabled && styles.disabled,
    style,
  ].filter(Boolean);

  const textStyles = [
    styles.text,
    styles[`${variant}Text`],
    styles[`${size}Text`],
    disabled && styles.disabledText,
    textStyle,
  ].filter(Boolean);

  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 20;
  const iconColor = variant === 'primary' ? theme.colors.text.inverse : theme.colors.primary.navy;

  const renderIcon = () => {
    if (loading) {
      return <ActivityIndicator size="small" color={iconColor} style={styles.icon} />;
    }
    
    if (icon) {
      return (
        <MaterialCommunityIcons
          name={icon}
          size={iconSize}
          color={iconColor}
          style={[styles.icon, iconPosition === 'right' && styles.iconRight].filter(Boolean)}
        />
      );
    }
    
    return null;
  };

  return (
    <TouchableOpacity
      style={buttonStyles}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading }}
    >
      {iconPosition === 'left' && renderIcon()}
      <Text style={textStyles}>{title}</Text>
      {iconPosition === 'right' && renderIcon()}
    </TouchableOpacity>
  );
};

const getVariantStyles = (variant: 'primary' | 'secondary' | 'outline' | 'ghost', disabled: boolean) => {
  const baseStyles = {
    primary: {
      backgroundColor: disabled ? theme.colors.neutral[300] : theme.colors.primary.navy,
      borderColor: disabled ? theme.colors.neutral[300] : theme.colors.primary.navy,
      shadowColor: theme.colors.primary.navy,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: disabled ? 0 : 0.3,
      shadowRadius: 8,
      elevation: disabled ? 0 : 6,
    },
    secondary: {
      backgroundColor: disabled ? theme.colors.neutral[100] : theme.colors.primary.saffron,
      borderColor: disabled ? theme.colors.neutral[300] : theme.colors.primary.saffron,
      shadowColor: theme.colors.primary.saffron,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: disabled ? 0 : 0.3,
      shadowRadius: 8,
      elevation: disabled ? 0 : 6,
    },
    outline: {
      backgroundColor: 'transparent',
      borderColor: disabled ? theme.colors.neutral[300] : theme.colors.primary.navy,
      borderWidth: 2,
      shadowColor: theme.colors.primary.navy,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: disabled ? 0 : 0.1,
      shadowRadius: 4,
      elevation: disabled ? 0 : 2,
    },
    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
  };

  return baseStyles[variant];
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.md,
    minHeight: theme.accessibility.minTouchTarget,
    ...theme.shadows.sm,
  },
  
  // Variants
  primary: {
    backgroundColor: theme.colors.primary.navy,
  },
  secondary: {
    backgroundColor: theme.colors.primary.saffron,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: theme.colors.primary.navy,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  
  // Sizes
  sm: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  md: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  lg: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
  },
  
  // States
  disabled: {
    opacity: 0.5,
  },
  fullWidth: {
    width: '100%',
  },
  
  // Text styles
  text: {
    fontWeight: '600' as const,
    textAlign: 'center',
  },
  primaryText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.base,
  },
  secondaryText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.base,
  },
  outlineText: {
    color: theme.colors.primary.navy,
    fontSize: theme.typography.fontSize.base,
  },
  ghostText: {
    color: theme.colors.primary.navy,
    fontSize: theme.typography.fontSize.base,
  },
  
  // Size-specific text
  smText: {
    fontSize: theme.typography.fontSize.sm,
  },
  mdText: {
    fontSize: theme.typography.fontSize.base,
  },
  lgText: {
    fontSize: theme.typography.fontSize.lg,
  },
  
  disabledText: {
    opacity: 0.7,
  },
  
  // Icon styles
  icon: {
    marginHorizontal: theme.spacing.xs,
  },
  iconRight: {
    marginLeft: theme.spacing.sm,
    marginRight: 0,
  },
});

export default Button;
