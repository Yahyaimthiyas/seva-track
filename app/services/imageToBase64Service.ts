import * as FileSystem from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

export interface ImageProcessingOptions {
  quality?: number; // 0-1, default 0.8
  maxWidth?: number; // default 1920
  maxHeight?: number; // default 1080
  format?: 'jpeg' | 'png'; // default 'jpeg'
}

export interface ProcessedImage {
  id: string;
  base64: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  originalUri: string;
}

/**
 * Service for converting images to base64 for Firestore storage
 */
export class ImageToBase64Service {
  
  /**
   * Convert image URI to base64 string with compression
   */
  static async convertImageToBase64(
    imageUri: string,
    options: ImageProcessingOptions = {}
  ): Promise<ProcessedImage> {
    try {
      const {
        quality = 0.8,
        maxWidth = 1920,
        maxHeight = 1080,
        format = 'jpeg'
      } = options;

      console.log('Converting image to base64:', imageUri);

      // First, get image info
      const imageInfo = await FileSystem.getInfoAsync(imageUri);
      if (!imageInfo.exists) {
        throw new Error('Image file does not exist');
      }

      // Compress and resize image
      const manipulatedImage = await manipulateAsync(
        imageUri,
        [
          { resize: { width: maxWidth, height: maxHeight } }
        ],
        {
          compress: quality,
          format: format === 'jpeg' ? SaveFormat.JPEG : SaveFormat.PNG,
          base64: true
        }
      );

      if (!manipulatedImage.base64) {
        throw new Error('Failed to generate base64 data');
      }

      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const base64WithPrefix = `data:${mimeType};base64,${manipulatedImage.base64}`;
      
      // Calculate approximate size of base64 string
      const base64Size = Math.ceil(manipulatedImage.base64.length * 0.75); // base64 is ~33% larger than binary

      return {
        id: this.generateImageId(),
        base64: base64WithPrefix,
        mimeType,
        size: base64Size,
        width: manipulatedImage.width,
        height: manipulatedImage.height,
        originalUri: imageUri
      };

    } catch (error: any) {
      console.error('Error converting image to base64:', error);
      throw new Error(`Failed to process image: ${error.message}`);
    }
  }

  /**
   * Convert multiple images to base64
   */
  static async convertMultipleImages(
    imageUris: string[],
    options: ImageProcessingOptions = {},
    onProgress?: (index: number, total: number, result: ProcessedImage) => void
  ): Promise<ProcessedImage[]> {
    const results: ProcessedImage[] = [];
    
    for (let i = 0; i < imageUris.length; i++) {
      try {
        const result = await this.convertImageToBase64(imageUris[i], options);
        results.push(result);
        
        if (onProgress) {
          onProgress(i + 1, imageUris.length, result);
        }
      } catch (error) {
        console.error(`Failed to process image ${i + 1}:`, error);
        // Continue with other images
      }
    }

    return results;
  }

  /**
   * Validate image before processing
   */
  static async validateImage(imageUri: string): Promise<{
    isValid: boolean;
    error?: string;
    size?: number;
  }> {
    try {
      const imageInfo = await FileSystem.getInfoAsync(imageUri);
      
      if (!imageInfo.exists) {
        return { isValid: false, error: 'Image file does not exist' };
      }

      const size = imageInfo.size || 0;
      const maxSize = 50 * 1024 * 1024; // 50MB limit

      if (size > maxSize) {
        return { 
          isValid: false, 
          error: `Image too large: ${this.formatFileSize(size)}. Maximum allowed: ${this.formatFileSize(maxSize)}` 
        };
      }

      // Check if it's an image by trying to manipulate it
      try {
        await manipulateAsync(imageUri, [], { compress: 1 });
        return { isValid: true, size };
      } catch {
        return { isValid: false, error: 'Invalid image format' };
      }

    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  /**
   * Get optimal compression settings based on image size
   */
  static getOptimalSettings(
    originalSize: number,
    targetSizeKB: number = 500
  ): ImageProcessingOptions {
    const targetSizeBytes = targetSizeKB * 1024;
    
    if (originalSize <= targetSizeBytes) {
      return { quality: 0.9, maxWidth: 1920, maxHeight: 1080 };
    }

    const compressionRatio = targetSizeBytes / originalSize;
    
    if (compressionRatio > 0.5) {
      return { quality: 0.8, maxWidth: 1600, maxHeight: 1200 };
    } else if (compressionRatio > 0.3) {
      return { quality: 0.7, maxWidth: 1280, maxHeight: 960 };
    } else {
      return { quality: 0.6, maxWidth: 1024, maxHeight: 768 };
    }
  }

  /**
   * Create thumbnail from image
   */
  static async createThumbnail(
    imageUri: string,
    size: number = 200
  ): Promise<ProcessedImage> {
    return this.convertImageToBase64(imageUri, {
      quality: 0.7,
      maxWidth: size,
      maxHeight: size,
      format: 'jpeg'
    });
  }

  /**
   * Extract base64 data without data URL prefix
   */
  static extractBase64Data(base64WithPrefix: string): string {
    const base64Index = base64WithPrefix.indexOf('base64,');
    if (base64Index === -1) {
      return base64WithPrefix; // Already without prefix
    }
    return base64WithPrefix.substring(base64Index + 7);
  }

  /**
   * Add data URL prefix to base64 string
   */
  static addBase64Prefix(base64Data: string, mimeType: string = 'image/jpeg'): string {
    if (base64Data.startsWith('data:')) {
      return base64Data; // Already has prefix
    }
    return `data:${mimeType};base64,${base64Data}`;
  }

  /**
   * Generate unique image ID
   */
  private static generateImageId(): string {
    return `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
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
   * Get compression statistics
   */
  static getCompressionStats(
    originalSize: number,
    compressedSize: number
  ): {
    originalSize: number;
    compressedSize: number;
    savedBytes: number;
    compressionRatio: number;
    spaceSavedPercent: number;
  } {
    const savedBytes = originalSize - compressedSize;
    const compressionRatio = compressedSize / originalSize;
    const spaceSavedPercent = (savedBytes / originalSize) * 100;

    return {
      originalSize,
      compressedSize,
      savedBytes,
      compressionRatio,
      spaceSavedPercent
    };
  }
}
