import { InteractionManager, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Performance optimization utilities for React Native
 */

interface PerformanceMetrics {
  screenLoadTime: number;
  imageLoadTime: number;
  apiResponseTime: number;
  memoryUsage?: number;
}

export class PerformanceMonitor {
  private static metrics: Map<string, number> = new Map();
  private static readonly STORAGE_KEY = '@sevatrack_performance';

  /**
   * Start timing an operation
   */
  static startTiming(operation: string): void {
    this.metrics.set(operation, Date.now());
  }

  /**
   * End timing and log result
   */
  static endTiming(operation: string): number {
    const startTime = this.metrics.get(operation);
    if (!startTime) return 0;

    const duration = Date.now() - startTime;
    this.metrics.delete(operation);
    
    console.log(`⏱️ ${operation}: ${duration}ms`);
    this.logMetric(operation, duration);
    
    return duration;
  }

  /**
   * Log performance metric
   */
  private static async logMetric(operation: string, duration: number): Promise<void> {
    try {
      const existing = await AsyncStorage.getItem(this.STORAGE_KEY);
      const metrics = existing ? JSON.parse(existing) : {};
      
      if (!metrics[operation]) {
        metrics[operation] = [];
      }
      
      metrics[operation].push({
        duration,
        timestamp: Date.now(),
      });

      // Keep only last 50 entries per operation
      if (metrics[operation].length > 50) {
        metrics[operation] = metrics[operation].slice(-50);
      }

      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(metrics));
    } catch (error) {
      console.error('Error logging performance metric:', error);
    }
  }

  /**
   * Get performance report
   */
  static async getPerformanceReport(): Promise<any> {
    try {
      const data = await AsyncStorage.getItem(this.STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('Error getting performance report:', error);
      return {};
    }
  }
}

/**
 * Debounce function calls to improve performance
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Throttle function calls
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Run expensive operations after interactions
 */
export function runAfterInteractions(callback: () => void): void {
  InteractionManager.runAfterInteractions(callback);
}

/**
 * Lazy load components for better performance
 */
export function createLazyComponent<T>(
  importFunc: () => Promise<{ default: React.ComponentType<T> }>
) {
  const React = require('react');
  return React.lazy(importFunc);
}

/**
 * Memory management utilities
 */
export class MemoryManager {
  /**
   * Clear image cache
   */
  static async clearImageCache(): Promise<void> {
    try {
      const { FileSystem } = await import('expo-file-system');
      const cacheDir = `${FileSystem.cacheDirectory}images/`;
      
      const dirInfo = await FileSystem.getInfoAsync(cacheDir);
      if (dirInfo.exists) {
        await FileSystem.deleteAsync(cacheDir, { idempotent: true });
      }
    } catch (error) {
      console.error('Error clearing image cache:', error);
    }
  }

  /**
   * Get cache size
   */
  static async getCacheSize(): Promise<number> {
    try {
      const { FileSystem } = await import('expo-file-system');
      const cacheDir = FileSystem.cacheDirectory;
      
      if (!cacheDir) return 0;
      
      const dirInfo = await FileSystem.getInfoAsync(cacheDir);
      return dirInfo.size || 0;
    } catch (error) {
      console.error('Error getting cache size:', error);
      return 0;
    }
  }
}

/**
 * Network optimization utilities
 */
export class NetworkOptimizer {
  private static requestQueue: Array<() => Promise<any>> = [];
  private static isProcessing = false;

  /**
   * Queue network requests to prevent overwhelming
   */
  static async queueRequest<T>(request: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.requestQueue.push(async () => {
        try {
          const result = await request();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });

      this.processQueue();
    });
  }

  private static async processQueue(): Promise<void> {
    if (this.isProcessing || this.requestQueue.length === 0) return;

    this.isProcessing = true;

    while (this.requestQueue.length > 0) {
      const request = this.requestQueue.shift();
      if (request) {
        try {
          await request();
        } catch (error) {
          console.error('Queued request failed:', error);
        }
      }
      
      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    this.isProcessing = false;
  }
}

/**
 * Image optimization for better performance
 */
export class ImagePerformance {
  /**
   * Preload critical images
   */
  static async preloadImages(imageUrls: string[]): Promise<void> {
    const { Image } = await import('expo-image');
    
    const preloadPromises = imageUrls.map(url => 
      Image.prefetch(url).catch(error => 
        console.warn(`Failed to preload image: ${url}`, error)
      )
    );

    await Promise.allSettled(preloadPromises);
  }

  /**
   * Get optimal image size for device
   */
  static getOptimalImageSize(screenWidth: number, screenHeight: number): { width: number; height: number } {
    const pixelRatio = Platform.select({
      ios: 2,
      android: 1.5,
      default: 1,
    });

    return {
      width: Math.round(screenWidth * pixelRatio),
      height: Math.round(screenHeight * pixelRatio),
    };
  }
}
