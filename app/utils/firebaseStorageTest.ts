import { FirebaseStorageService } from '../services/firebaseStorageService';

/**
 * Test Firebase Storage functionality
 */
export class FirebaseStorageTest {
  
  /**
   * Run comprehensive Firebase Storage tests
   */
  static async runTests(): Promise<{
    success: boolean;
    results: {
      connection: boolean;
      canUpload: boolean;
      storageConfig: any;
      errors: string[];
    };
  }> {
    const results = {
      connection: false,
      canUpload: false,
      storageConfig: null,
      errors: [] as string[]
    };

    try {
      console.log('🔥 Testing Firebase Storage...');

      // Test 1: Basic connection
      console.log('📡 Testing connection...');
      results.connection = await FirebaseStorageService.testConnection();
      
      if (!results.connection) {
        results.errors.push('Failed to connect to Firebase Storage');
      }

      // Test 2: Check storage configuration
      console.log('⚙️ Checking storage configuration...');
      const storageInfo = await FirebaseStorageService.getStorageInfo();
      results.canUpload = storageInfo.canUpload;
      results.storageConfig = storageInfo;
      
      if (!storageInfo.canUpload) {
        results.errors.push(`Storage not available: ${storageInfo.error}`);
      }

      // Test 3: Check Firebase config
      console.log('🔧 Checking Firebase configuration...');
      const { storage } = await import('../config/firebase');
      
      if (!storage) {
        results.errors.push('Firebase Storage not initialized');
      } else {
        console.log('✅ Firebase Storage initialized successfully');
      }

      const success = results.connection && results.canUpload && results.errors.length === 0;
      
      console.log('🎯 Test Results:', {
        success,
        connection: results.connection,
        canUpload: results.canUpload,
        errors: results.errors
      });

      return { success, results };

    } catch (error) {
      console.error('❌ Firebase Storage test failed:', error);
      results.errors.push(`Test execution failed: ${error.message}`);
      
      return { 
        success: false, 
        results 
      };
    }
  }

  /**
   * Quick storage availability check
   */
  static async quickCheck(): Promise<boolean> {
    try {
      const { results } = await this.runTests();
      return results.connection && results.canUpload;
    } catch (error) {
      console.error('Quick check failed:', error);
      return false;
    }
  }

  /**
   * Get detailed storage status
   */
  static async getStorageStatus(): Promise<{
    available: boolean;
    bucket: string;
    configured: boolean;
    errors: string[];
  }> {
    try {
      const { storage } = await import('../config/firebase');
      const firebaseConfig = {
        storageBucket: "civic-e7530.firebasestorage.app"
      };

      const status = {
        available: false,
        bucket: firebaseConfig.storageBucket,
        configured: !!storage,
        errors: [] as string[]
      };

      if (!storage) {
        status.errors.push('Firebase Storage not initialized');
        return status;
      }

      if (!firebaseConfig.storageBucket) {
        status.errors.push('Storage bucket not configured');
        return status;
      }

      // Test basic functionality
      const storageInfo = await FirebaseStorageService.getStorageInfo();
      status.available = storageInfo.canUpload;
      
      if (!storageInfo.canUpload && storageInfo.error) {
        status.errors.push(storageInfo.error);
      }

      return status;

    } catch (error) {
      return {
        available: false,
        bucket: 'unknown',
        configured: false,
        errors: [`Status check failed: ${error.message}`]
      };
    }
  }
}
