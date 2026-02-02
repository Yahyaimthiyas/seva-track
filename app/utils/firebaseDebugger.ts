import { auth, storage } from '../config/firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import NetInfo from '@react-native-community/netinfo';

/**
 * Firebase Storage Debugger - Helps diagnose storage issues
 */
export class FirebaseDebugger {
  
  /**
   * Run comprehensive Firebase Storage diagnostics
   */
  static async runStorageDiagnostics(): Promise<{
    success: boolean;
    issues: string[];
    recommendations: string[];
  }> {
    const issues: string[] = [];
    const recommendations: string[] = [];

    console.log('🔍 Starting Firebase Storage Diagnostics...');

    // 1. Check Authentication
    console.log('1️⃣ Checking Authentication...');
    if (!auth.currentUser) {
      issues.push('User is not authenticated');
      recommendations.push('Sign in before uploading files');
    } else {
      console.log('✅ User authenticated:', auth.currentUser.email);
    }

    // 2. Check Network Connectivity
    console.log('2️⃣ Checking Network...');
    const netState = await NetInfo.fetch();
    if (!netState.isConnected) {
      issues.push('No internet connection');
      recommendations.push('Check your internet connection');
    } else {
      console.log('✅ Network connected');
    }

    // 3. Check Firebase Storage Configuration
    console.log('3️⃣ Checking Storage Configuration...');
    try {
      if (!storage) {
        issues.push('Firebase Storage not initialized');
        recommendations.push('Check Firebase configuration in config/firebase.ts');
      } else {
        console.log('✅ Storage instance available');
        console.log('Storage bucket:', storage.app.options.storageBucket);
        
        if (!storage.app.options.storageBucket) {
          issues.push('Storage bucket not configured');
          recommendations.push('Add storageBucket to Firebase config');
        }
      }
    } catch (error) {
      issues.push(`Storage configuration error: ${error}`);
      recommendations.push('Review Firebase project setup');
    }

    // 4. Test Basic Storage Operations
    console.log('4️⃣ Testing Storage Operations...');
    try {
      await this.testStorageConnection();
      console.log('✅ Storage connection test passed');
    } catch (error: any) {
      issues.push(`Storage connection failed: ${error.message}`);
      recommendations.push('Check Firebase Storage rules and permissions');
      console.error('❌ Storage test failed:', error);
    }

    // 5. Check Storage Rules (if possible)
    console.log('5️⃣ Checking Storage Rules...');
    recommendations.push('Verify Firebase Storage rules allow authenticated users to read/write');

    const success = issues.length === 0;
    
    console.log('\n📊 Diagnostics Summary:');
    console.log(`Status: ${success ? '✅ All checks passed' : '❌ Issues found'}`);
    
    if (issues.length > 0) {
      console.log('\n🚨 Issues Found:');
      issues.forEach((issue, index) => {
        console.log(`${index + 1}. ${issue}`);
      });
    }

    if (recommendations.length > 0) {
      console.log('\n💡 Recommendations:');
      recommendations.forEach((rec, index) => {
        console.log(`${index + 1}. ${rec}`);
      });
    }

    return { success, issues, recommendations };
  }

  /**
   * Test basic storage connection with minimal file
   */
  private static async testStorageConnection(): Promise<void> {
    const testData = new Blob(['test'], { type: 'text/plain' });
    const testRef = ref(storage, `debug/test_${Date.now()}.txt`);
    
    // Upload test file
    await uploadBytes(testRef, testData);
    
    // Get download URL
    const downloadURL = await getDownloadURL(testRef);
    
    // Verify URL is accessible
    const response = await fetch(downloadURL);
    if (!response.ok) {
      throw new Error(`Test file not accessible: ${response.status}`);
    }
    
    // Clean up
    await deleteObject(testRef);
  }

  /**
   * Test image upload with detailed logging
   */
  static async testImageUpload(imageUri: string): Promise<{
    success: boolean;
    error?: string;
    details: any;
  }> {
    const details: any = {
      imageUri,
      timestamp: new Date().toISOString(),
      user: auth.currentUser?.email || 'anonymous'
    };

    try {
      console.log('🖼️ Testing image upload...');
      console.log('Image URI:', imageUri);

      // Check file exists
      const response = await fetch(imageUri);
      if (!response.ok) {
        throw new Error(`Cannot access image file: ${response.status}`);
      }

      const blob = await response.blob();
      details.fileSize = blob.size;
      details.fileType = blob.type;

      console.log('File details:', {
        size: blob.size,
        type: blob.type
      });

      // Create storage reference
      const fileName = `test_upload_${Date.now()}.jpg`;
      const storageRef = ref(storage, `debug/${fileName}`);
      details.storagePath = `debug/${fileName}`;

      // Upload with metadata
      const metadata = {
        customMetadata: {
          uploadedBy: auth.currentUser?.email || 'anonymous',
          uploadedAt: new Date().toISOString(),
          testUpload: 'true'
        }
      };

      await uploadBytes(storageRef, blob, metadata);
      console.log('✅ Upload successful');

      // Get download URL
      const downloadURL = await getDownloadURL(storageRef);
      details.downloadURL = downloadURL;
      console.log('✅ Download URL obtained');

      // Clean up test file
      await deleteObject(storageRef);
      console.log('✅ Test file cleaned up');

      return { success: true, details };

    } catch (error: any) {
      console.error('❌ Image upload test failed:', error);
      details.error = {
        code: error.code,
        message: error.message,
        stack: error.stack
      };

      return {
        success: false,
        error: error.message,
        details
      };
    }
  }

  /**
   * Check Firebase project configuration
   */
  static checkFirebaseConfig(): {
    valid: boolean;
    issues: string[];
  } {
    const issues: string[] = [];

    try {
      const config = storage.app.options;
      
      console.log('🔧 Firebase Configuration:');
      console.log('Project ID:', config.projectId);
      console.log('Storage Bucket:', config.storageBucket);
      console.log('API Key:', config.apiKey ? '✅ Present' : '❌ Missing');
      console.log('Auth Domain:', config.authDomain);

      if (!config.projectId) {
        issues.push('Missing projectId in Firebase config');
      }

      if (!config.storageBucket) {
        issues.push('Missing storageBucket in Firebase config');
      }

      if (!config.apiKey) {
        issues.push('Missing apiKey in Firebase config');
      }

      if (!config.authDomain) {
        issues.push('Missing authDomain in Firebase config');
      }

    } catch (error) {
      issues.push(`Error reading Firebase config: ${error}`);
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Generate detailed error report
   */
  static async generateErrorReport(): Promise<string> {
    const report = [];
    
    report.push('=== FIREBASE STORAGE ERROR REPORT ===');
    report.push(`Generated: ${new Date().toISOString()}`);
    report.push('');

    // Basic info
    report.push('--- BASIC INFO ---');
    report.push(`User: ${auth.currentUser?.email || 'Not authenticated'}`);
    report.push(`User ID: ${auth.currentUser?.uid || 'N/A'}`);
    
    const netState = await NetInfo.fetch();
    report.push(`Network: ${netState.isConnected ? 'Connected' : 'Disconnected'}`);
    report.push(`Connection Type: ${netState.type}`);
    report.push('');

    // Firebase config
    report.push('--- FIREBASE CONFIG ---');
    const configCheck = this.checkFirebaseConfig();
    if (configCheck.valid) {
      report.push('✅ Configuration appears valid');
    } else {
      report.push('❌ Configuration issues found:');
      configCheck.issues.forEach(issue => {
        report.push(`  - ${issue}`);
      });
    }
    report.push('');

    // Storage diagnostics
    report.push('--- STORAGE DIAGNOSTICS ---');
    try {
      const diagnostics = await this.runStorageDiagnostics();
      if (diagnostics.success) {
        report.push('✅ All diagnostics passed');
      } else {
        report.push('❌ Issues found:');
        diagnostics.issues.forEach(issue => {
          report.push(`  - ${issue}`);
        });
        report.push('');
        report.push('💡 Recommendations:');
        diagnostics.recommendations.forEach(rec => {
          report.push(`  - ${rec}`);
        });
      }
    } catch (error) {
      report.push(`❌ Diagnostics failed: ${error}`);
    }

    return report.join('\n');
  }
}
