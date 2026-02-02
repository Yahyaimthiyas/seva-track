import React, { memo, useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, ViewStyle } from 'react-native';
import { theme } from '../../design/theme';

interface SkeletonLoaderProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
  animated?: boolean;
}

export const SkeletonLoader = memo<SkeletonLoaderProps>(({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
  animated = true
}) => {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: false,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: false,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [animatedValue, animated]);

  const backgroundColor = animated
    ? animatedValue.interpolate({
        inputRange: [0, 1],
        outputRange: [theme.colors.neutral[200], theme.colors.neutral[300]],
      })
    : theme.colors.neutral[200];

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
          backgroundColor,
        },
        style,
      ]}
    />
  );
});

SkeletonLoader.displayName = 'SkeletonLoader';

// Pre-built skeleton components for common use cases
export const ReportItemSkeleton = memo(() => (
  <View style={styles.reportItemSkeleton}>
    <SkeletonLoader width={48} height={48} borderRadius={24} />
    <View style={styles.reportTextSkeleton}>
      <SkeletonLoader width="70%" height={16} />
      <SkeletonLoader width="40%" height={14} style={{ marginTop: 4 }} />
    </View>
    <SkeletonLoader width={24} height={24} borderRadius={12} />
  </View>
));

ReportItemSkeleton.displayName = 'ReportItemSkeleton';

export const ChartSkeleton = memo(() => (
  <View style={styles.chartSkeleton}>
    <SkeletonLoader width="60%" height={20} style={{ marginBottom: 16 }} />
    <View style={styles.chartBarsSkeleton}>
      {[1, 2, 3, 4].map((_, index) => (
        <View key={index} style={styles.chartBarSkeleton}>
          <SkeletonLoader 
            width={30} 
            height={Math.random() * 80 + 40} 
            borderRadius={2}
          />
          <SkeletonLoader 
            width={40} 
            height={12} 
            style={{ marginTop: 8 }} 
          />
        </View>
      ))}
    </View>
  </View>
));

ChartSkeleton.displayName = 'ChartSkeleton';

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: theme.colors.neutral[200],
  },
  reportItemSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.lg,
    marginBottom: 8,
  },
  reportTextSkeleton: {
    flex: 1,
    marginLeft: 16,
  },
  chartSkeleton: {
    padding: 16,
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.lg,
    marginBottom: 16,
  },
  chartBarsSkeleton: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 120,
  },
  chartBarSkeleton: {
    alignItems: 'center',
    flex: 1,
  },
});
