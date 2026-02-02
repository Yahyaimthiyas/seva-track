import React, { memo, useState, useCallback } from 'react';
import { Image, View, StyleSheet, ActivityIndicator, ImageStyle, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../design/theme';

interface OptimizedImageProps {
  source: { uri: string } | number;
  style?: ImageStyle;
  containerStyle?: ViewStyle;
  placeholder?: boolean;
  placeholderIcon?: string;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
  onLoad?: () => void;
  onError?: () => void;
}

export const OptimizedImage = memo<OptimizedImageProps>(({
  source,
  style,
  containerStyle,
  placeholder = true,
  placeholderIcon = 'image-outline',
  resizeMode = 'cover',
  onLoad,
  onError
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const handleLoad = useCallback(() => {
    setLoading(false);
    setError(false);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    setLoading(false);
    setError(true);
    onError?.();
  }, [onError]);

  const handleLoadStart = useCallback(() => {
    setLoading(true);
    setError(false);
  }, []);

  return (
    <View style={[styles.container, containerStyle]}>
      <Image
        source={source}
        style={[styles.image, style]}
        resizeMode={resizeMode}
        onLoad={handleLoad}
        onError={handleError}
        onLoadStart={handleLoadStart}
        // Performance optimizations
        progressiveRenderingEnabled={true}
        fadeDuration={200}
        // Cache image for better performance
        cache="force-cache"
      />
      
      {/* Loading indicator */}
      {loading && placeholder && (
        <View style={[styles.placeholder, style]}>
          <ActivityIndicator 
            size="small" 
            color={theme.colors.primary.saffron} 
          />
        </View>
      )}
      
      {/* Error placeholder */}
      {error && placeholder && (
        <View style={[styles.placeholder, styles.errorPlaceholder, style]}>
          <MaterialCommunityIcons
            name={placeholderIcon as any}
            size={24}
            color={theme.colors.text.tertiary}
          />
        </View>
      )}
    </View>
  );
});

OptimizedImage.displayName = 'OptimizedImage';

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background.tertiary,
  },
  errorPlaceholder: {
    backgroundColor: theme.colors.background.secondary,
  },
});
