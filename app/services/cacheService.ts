import AsyncStorage from '@react-native-async-storage/async-storage';

interface CacheItem<T> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

class CacheService {
  private static instance: CacheService;
  private memoryCache = new Map<string, CacheItem<any>>();

  static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  // Set cache with TTL (time to live)
  async set<T>(key: string, data: T, ttlMinutes: number = 5): Promise<void> {
    const ttl = ttlMinutes * 60 * 1000; // Convert to milliseconds
    const cacheItem: CacheItem<T> = {
      data,
      timestamp: Date.now(),
      ttl,
    };

    // Store in memory cache for immediate access
    this.memoryCache.set(key, cacheItem);

    // Store in AsyncStorage for persistence
    try {
      await AsyncStorage.setItem(key, JSON.stringify(cacheItem));
    } catch (error) {
      console.warn('Failed to store in AsyncStorage:', error);
    }
  }

  // Get from cache
  async get<T>(key: string): Promise<T | null> {
    // Check memory cache first
    const memoryCacheItem = this.memoryCache.get(key);
    if (memoryCacheItem && this.isValid(memoryCacheItem)) {
      return memoryCacheItem.data;
    }

    // Check AsyncStorage
    try {
      const stored = await AsyncStorage.getItem(key);
      if (stored) {
        const cacheItem: CacheItem<T> = JSON.parse(stored);
        if (this.isValid(cacheItem)) {
          // Update memory cache
          this.memoryCache.set(key, cacheItem);
          return cacheItem.data;
        } else {
          // Remove expired item
          await this.remove(key);
        }
      }
    } catch (error) {
      console.warn('Failed to read from AsyncStorage:', error);
    }

    return null;
  }

  // Check if cache item is still valid
  private isValid<T>(cacheItem: CacheItem<T>): boolean {
    return Date.now() - cacheItem.timestamp < cacheItem.ttl;
  }

  // Remove from cache
  async remove(key: string): Promise<void> {
    this.memoryCache.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.warn('Failed to remove from AsyncStorage:', error);
    }
  }

  // Clear all cache
  async clear(): Promise<void> {
    this.memoryCache.clear();
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('cache_'));
      await AsyncStorage.multiRemove(cacheKeys);
    } catch (error) {
      console.warn('Failed to clear AsyncStorage:', error);
    }
  }

  // Generate cache key with prefix
  generateKey(prefix: string, ...params: string[]): string {
    return `cache_${prefix}_${params.join('_')}`;
  }
}

export default CacheService.getInstance();
