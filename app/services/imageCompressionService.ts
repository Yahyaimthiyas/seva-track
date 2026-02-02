import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';

export interface CompressionOptions {
  quality?: number; // 0-1, default 0.8
  maxWidth?: number; // default 1920
  maxHeight?: number; // default 1080
  format?: 'jpeg' | 'png'; // default 'jpeg'
  preserveAspectRatio?: boolean; // default true
}

export interface CompressionResult {
  uri: string;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  width: number;
  height: number;
}

/**
 * Service for compressing and optimizing images before upload
 */
export class ImageCompressionService {
  
  /**
   * Default compression options for reports
   */
  private static readonly DEFAULT_OPTIONS: Required<CompressionOptions> = {
    quality: 0.8,
    maxWidth: 1920,
    maxHeight: 1080,
    format: 'jpeg',
    preserveAspectRatio: true
  };

  /**
   * Compress a single image
   */
  static async compressImage(
    imageUri: string, 
    options: CompressionOptions = {}
  ): Promise<CompressionResult> {
    try {
      // Get original file info
      const originalFileInfo = await FileSystem.getInfoAsync(imageUri);
      if (!originalFileInfo.exists) {
        throw new Error('Image file does not exist');
      }

      const originalSize = originalFileInfo.size || 0;

      // Merge with default options
      const finalOptions = { ...this.DEFAULT_OPTIONS, ...options };

      // Get image dimensions
      const imageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG }
      );

      // Calculate resize dimensions if needed
      const resizeActions: ImageManipulator.Action[] = [];
      
      if (imageInfo.width > finalOptions.maxWidth || imageInfo.height > finalOptions.maxHeight) {
        let newWidth = imageInfo.width;
        let newHeight = imageInfo.height;

        if (finalOptions.preserveAspectRatio) {
          const aspectRatio = imageInfo.width / imageInfo.height;
          
          if (imageInfo.width > finalOptions.maxWidth) {
            newWidth = finalOptions.maxWidth;
            newHeight = newWidth / aspectRatio;
          }
          
          if (newHeight > finalOptions.maxHeight) {
            newHeight = finalOptions.maxHeight;
            newWidth = newHeight * aspectRatio;
          }
        } else {
          newWidth = Math.min(imageInfo.width, finalOptions.maxWidth);
          newHeight = Math.min(imageInfo.height, finalOptions.maxHeight);
        }

        resizeActions.push({
          resize: {
            width: Math.round(newWidth),
            height: Math.round(newHeight)
          }
        });
      }

      // Compress the image
      const compressedImage = await ImageManipulator.manipulateAsync(
        imageUri,
        resizeActions,
        {
          compress: finalOptions.quality,
          format: finalOptions.format === 'png' 
            ? ImageManipulator.SaveFormat.PNG 
            : ImageManipulator.SaveFormat.JPEG
        }
      );

      // Get compressed file info
      const compressedFileInfo = await FileSystem.getInfoAsync(compressedImage.uri);
      const compressedSize = compressedFileInfo.size || 0;

      const compressionRatio = originalSize > 0 ? compressedSize / originalSize : 1;

      return {
        uri: compressedImage.uri,
        originalSize,
        compressedSize,
        compressionRatio,
        width: compressedImage.width,
        height: compressedImage.height
      };

    } catch (error) {
      console.error('Image compression error:', error);
      throw new Error(`Failed to compress image: ${error.message}`);
    }
  }

  /**
   * Compress multiple images
   */
  static async compressImages(
    imageUris: string[],
    options: CompressionOptions = {},
    onProgress?: (index: number, result: CompressionResult) => void
  ): Promise<CompressionResult[]> {
    const results: CompressionResult[] = [];

    for (let i = 0; i < imageUris.length; i++) {
      try {
        const result = await this.compressImage(imageUris[i], options);
        results.push(result);
        
        if (onProgress) {
          onProgress(i, result);
        }
      } catch (error) {
        console.error(`Failed to compress image ${i}:`, error);
        throw error;
      }
    }

    return results;
  }

  /**
   * Get optimal compression settings based on image size and type
   */
  static getOptimalSettings(
    width: number, 
    height: number, 
    fileSize: number,
    targetSizeKB: number = 500
  ): CompressionOptions {
    const pixelCount = width * height;
    const targetSizeBytes = targetSizeKB * 1024;

    // Base quality on file size
    let quality = 0.8;
    if (fileSize > targetSizeBytes * 2) {
      quality = 0.6;
    } else if (fileSize > targetSizeBytes) {
      quality = 0.7;
    }

    // Base max dimensions on pixel count
    let maxWidth = 1920;
    let maxHeight = 1080;

    if (pixelCount > 8000000) { // > 8MP
      maxWidth = 1600;
      maxHeight = 900;
      quality = Math.min(quality, 0.7);
    } else if (pixelCount > 4000000) { // > 4MP
      maxWidth = 1920;
      maxHeight = 1080;
    }

    return {
      quality,
      maxWidth,
      maxHeight,
      format: 'jpeg',
      preserveAspectRatio: true
    };
  }

  /**
   * Create thumbnail from image
   */
  static async createThumbnail(
    imageUri: string,
    size: number = 200
  ): Promise<CompressionResult> {
    return this.compressImage(imageUri, {
      maxWidth: size,
      maxHeight: size,
      quality: 0.7,
      format: 'jpeg',
      preserveAspectRatio: true
    });
  }

  /**
   * Validate image before compression
   */
  static async validateImage(imageUri: string): Promise<{
    isValid: boolean;
    error?: string;
    width?: number;
    height?: number;
    size?: number;
  }> {
    try {
      // Check if file exists
      const fileInfo = await FileSystem.getInfoAsync(imageUri);
      if (!fileInfo.exists) {
        return { isValid: false, error: 'File does not exist' };
      }

      // Check file size (max 50MB)
      const maxSize = 50 * 1024 * 1024; // 50MB
      if (fileInfo.size && fileInfo.size > maxSize) {
        return { 
          isValid: false, 
          error: 'File too large (max 50MB)',
          size: fileInfo.size 
        };
      }

      // Try to get image dimensions
      const imageInfo = await ImageManipulator.manipulateAsync(
        imageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG }
      );

      // Check minimum dimensions
      if (imageInfo.width < 100 || imageInfo.height < 100) {
        return { 
          isValid: false, 
          error: 'Image too small (minimum 100x100)',
          width: imageInfo.width,
          height: imageInfo.height 
        };
      }

      return {
        isValid: true,
        width: imageInfo.width,
        height: imageInfo.height,
        size: fileInfo.size
      };

    } catch (error) {
      return { 
        isValid: false, 
        error: `Invalid image format: ${error.message}` 
      };
    }
  }

  /**
   * Get compression statistics
   */
  static getCompressionStats(results: CompressionResult[]): {
    totalOriginalSize: number;
    totalCompressedSize: number;
    totalSavings: number;
    averageCompressionRatio: number;
    totalImages: number;
  } {
    const totalOriginalSize = results.reduce((sum, result) => sum + result.originalSize, 0);
    const totalCompressedSize = results.reduce((sum, result) => sum + result.compressedSize, 0);
    const totalSavings = totalOriginalSize - totalCompressedSize;
    const averageCompressionRatio = results.length > 0 
      ? results.reduce((sum, result) => sum + result.compressionRatio, 0) / results.length 
      : 0;

    return {
      totalOriginalSize,
      totalCompressedSize,
      totalSavings,
      averageCompressionRatio,
      totalImages: results.length
    };
  }

  /**
   * Format file size for display
   */
  static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
