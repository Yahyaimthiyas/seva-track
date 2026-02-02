import { storage } from '../config/firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject, uploadBytesResumable } from 'firebase/storage';
import * as FileSystem from 'expo-file-system';
import NetInfo from '@react-native-community/netinfo';

export interface UploadResult {
  url: string;
  path: string;
  size: number;
}

export interface UploadProgress {
  bytesTransferred: number;
  totalBytes: number;
  progress: number;
}

/**
 * Firebase Storage Service for handling image uploads
 */
export class FirebaseStorageService {
  
  /**
   * Upload image to Firebase Storage with enhanced error handling
   */
  static async uploadImage(
    imageUri: string, 
    folder: string = 'reports',
    fileName?: string,
    onProgress?: (progress: UploadProgress) => void,
    retries: number = 3
  ): Promise<UploadResult> {
    // Check network connectivity first
    const netState = await NetInfo.fetch();
    if (!netState.isConnected) {
      throw new Error('No internet connection. Please check your network and try again.');
    }

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        // Generate unique filename if not provided
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substr(2, 9);
        const finalFileName = fileName || `image_${timestamp}_${randomId}.jpg`;
        
        // Create storage reference
        const storageRef = ref(storage, `${folder}/${finalFileName}`);
        
        // Validate file exists
        const fileInfo = await FileSystem.getInfoAsync(imageUri);
        if (!fileInfo.exists) {
          throw new Error(`File does not exist at path: ${imageUri}`);
        }

        // Check file size (max 50MB)
        const maxSize = 50 * 1024 * 1024;
        if (fileInfo.size && fileInfo.size > maxSize) {
          throw new Error(`File too large: ${this.formatFileSize(fileInfo.size)}. Maximum allowed: ${this.formatFileSize(maxSize)}`);
        }
        
        // Convert file to blob with timeout
        const response = await Promise.race([
          fetch(imageUri),
          new Promise<never>((_, reject) => 
            setTimeout(() => reject(new Error('File fetch timeout')), 30000)
          )
        ]);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch file: ${response.status} ${response.statusText}`);
        }
        
        const blob = await response.blob();
        
        if (!blob || blob.size === 0) {
          throw new Error('Invalid or empty file');
        }
        
        // Upload with progress tracking if callback provided
        if (onProgress) {
          const uploadTask = uploadBytesResumable(storageRef, blob, {
            customMetadata: {
              uploadedAt: new Date().toISOString(),
              originalPath: imageUri,
              attempt: (attempt + 1).toString()
            }
          });
          
          return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
              uploadTask.cancel();
              reject(new Error('Upload timeout after 5 minutes'));
            }, 5 * 60 * 1000); // 5 minute timeout

            uploadTask.on('state_changed',
              (snapshot) => {
                const progress = {
                  bytesTransferred: snapshot.bytesTransferred,
                  totalBytes: snapshot.totalBytes,
                  progress: (snapshot.bytesTransferred / snapshot.totalBytes) * 100
                };
                onProgress(progress);
              },
              (error) => {
                clearTimeout(timeout);
                console.error(`Upload error (attempt ${attempt + 1}):`, error);
                
                // Check if this is the last attempt
                if (attempt === retries - 1) {
                  reject(this.handleStorageError(error));
                } else {
                  // Will retry
                  reject(error);
                }
              },
              async () => {
                clearTimeout(timeout);
                try {
                  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                  resolve({
                    url: downloadURL,
                    path: `${folder}/${finalFileName}`,
                    size: blob.size
                  });
                } catch (error) {
                  reject(this.handleStorageError(error));
                }
              }
            );
          });
        } else {
          // Simple upload without progress tracking
          await uploadBytes(storageRef, blob, {
            customMetadata: {
              uploadedAt: new Date().toISOString(),
              originalPath: imageUri,
              attempt: (attempt + 1).toString()
            }
          });
          
          const downloadURL = await getDownloadURL(storageRef);
          
          return {
            url: downloadURL,
            path: `${folder}/${finalFileName}`,
            size: blob.size
          };
        }
        
      } catch (error: any) {
        console.error(`Firebase Storage upload error (attempt ${attempt + 1}):`, error);
        
        // If this is the last attempt, throw the error
        if (attempt === retries - 1) {
          throw this.handleStorageError(error);
        }
        
        // Wait before retry (exponential backoff)
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        console.log(`Retrying upload in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw new Error('Upload failed after all retry attempts');
  }
  
  /**
   * Upload multiple images
   */
  static async uploadMultipleImages(
    imageUris: string[],
    folder: string = 'reports',
    onProgress?: (index: number, progress: UploadProgress) => void
  ): Promise<UploadResult[]> {
    const results: UploadResult[] = [];
    
    for (let i = 0; i < imageUris.length; i++) {
      const progressCallback = onProgress 
        ? (progress: UploadProgress) => onProgress(i, progress)
        : undefined;
        
      const result = await this.uploadImage(
        imageUris[i], 
        folder, 
        undefined, 
        progressCallback
      );
      results.push(result);
    }
    
    return results;
  }
  
  /**
   * Delete image from Firebase Storage
   */
  static async deleteImage(imagePath: string): Promise<void> {
    try {
      const imageRef = ref(storage, imagePath);
      await deleteObject(imageRef);
      console.log('Image deleted successfully:', imagePath);
    } catch (error) {
      console.error('Delete error:', error);
      throw new Error(`Delete failed: ${error.message}`);
    }
  }
  
  /**
   * Handle Firebase Storage errors with user-friendly messages
   */
  private static handleStorageError(error: any): Error {
    const errorCode = error.code;
    const errorMessage = error.message;
    
    console.error('Firebase Storage Error Details:', {
      code: errorCode,
      message: errorMessage,
      serverResponse: error.serverResponse
    });
    
    switch (errorCode) {
      case 'storage/unauthorized':
        return new Error('Upload failed: You do not have permission to upload files. Please check your authentication.');
      
      case 'storage/canceled':
        return new Error('Upload was canceled. Please try again.');
      
      case 'storage/quota-exceeded':
        return new Error('Upload failed: Storage quota exceeded. Please contact support.');
      
      case 'storage/invalid-format':
        return new Error('Upload failed: Invalid file format. Please select a valid image file.');
      
      case 'storage/invalid-argument':
        return new Error('Upload failed: Invalid file or configuration. Please try again.');
      
      case 'storage/no-default-bucket':
        return new Error('Upload failed: Storage not configured properly. Please contact support.');
      
      case 'storage/cannot-slice-blob':
        return new Error('Upload failed: File processing error. Please try a different image.');
      
      case 'storage/server-file-wrong-size':
        return new Error('Upload failed: File size mismatch. Please try again.');
      
      case 'storage/unknown':
      default:
        // Check for network issues
        if (errorMessage.includes('network') || errorMessage.includes('timeout')) {
          return new Error('Upload failed: Network error. Please check your internet connection and try again.');
        }
        
        // Check for authentication issues
        if (errorMessage.includes('auth') || errorMessage.includes('permission')) {
          return new Error('Upload failed: Authentication error. Please sign in again and try again.');
        }
        
        return new Error(`Upload failed: ${errorMessage || 'Unknown error occurred'}. Please try again or contact support if the problem persists.`);
    }
  }

  /**
   * Format file size for display
   */
  private static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Test Firebase Storage connection
   */
  static async testConnection(): Promise<boolean> {
    try {
      // Check network first
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        console.error('No internet connection for storage test');
        return false;
      }

      // Create a small test file
      const testData = new Blob(['test'], { type: 'text/plain' });
      const testRef = ref(storage, `test/connection_test_${Date.now()}.txt`);
      
      // Upload test file with timeout
      await Promise.race([
        uploadBytes(testRef, testData),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Connection test timeout')), 10000)
        )
      ]);
      
      // Get download URL to verify upload
      const downloadURL = await getDownloadURL(testRef);
      
      // Clean up test file
      await deleteObject(testRef);
      
      console.log('Firebase Storage connection test successful');
      return true;
      
    } catch (error) {
      console.error('Firebase Storage connection test failed:', error);
      return false;
    }
  }
  
  /**
   * Get storage usage info (requires Firebase Admin SDK in production)
   */
  static async getStorageInfo(): Promise<{
    canUpload: boolean;
    error?: string;
  }> {
    try {
      // Test if we can create a reference (basic connectivity check)
      const testRef = ref(storage, 'test/connectivity_check');
      
      return {
        canUpload: true
      };
      
    } catch (error) {
      return {
        canUpload: false,
        error: error.message
      };
    }
  }
}
