import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';

interface OptimizationOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: ImageManipulator.SaveFormat;
}

interface OptimizedImage {
  uri: string;
  width: number;
  height: number;
  size: number;
  compressionRatio: number;
}

/**
 * Advanced image optimization service
 * Handles compression, resizing, and format conversion
 */
export class ImageOptimizationService {
  
  /**
   * Optimize image for upload with smart compression
   */
  static async optimizeForUpload(
    imageUri: string,
    options: OptimizationOptions = {}
  ): Promise<OptimizedImage> {
    const {
      maxWidth = 1024,
      maxHeight = 1024,
      quality = 0.8,
      format = ImageManipulator.SaveFormat.JPEG,
    } = options;

    try {
      // Get original image info
      const originalInfo = await FileSystem.getInfoAsync(imageUri);
      const originalSize = originalInfo.size || 0;

      // Get image dimensions
      const { width: originalWidth, height: originalHeight } = 
        await this.getImageDimensions(imageUri);

      // Calculate optimal dimensions
      const { width: targetWidth, height: targetHeight } = 
        this.calculateOptimalDimensions(originalWidth, originalHeight, maxWidth, maxHeight);

      // Determine if resizing is needed
      const needsResize = targetWidth < originalWidth || targetHeight < originalHeight;

      // Apply transformations
      const manipulations: ImageManipulator.Action[] = [];
      
      if (needsResize) {
        manipulations.push({
          resize: { width: targetWidth, height: targetHeight }
        });
      }

      // Optimize image
      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        manipulations,
        {
          compress: quality,
          format,
        }
      );

      // Get optimized file info
      const optimizedInfo = await FileSystem.getInfoAsync(result.uri);
      const optimizedSize = optimizedInfo.size || 0;

      return {
        uri: result.uri,
        width: result.width,
        height: result.height,
        size: optimizedSize,
        compressionRatio: originalSize > 0 ? optimizedSize / originalSize : 1,
      };

    } catch (error) {
      console.error('Image optimization failed:', error);
      throw new Error('Failed to optimize image');
    }
  }

  /**
   * Create thumbnail for preview
   */
  static async createThumbnail(
    imageUri: string,
    size: number = 200
  ): Promise<string> {
    try {
      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: size, height: size } }],
        {
          compress: 0.7,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      return result.uri;
    } catch (error) {
      console.error('Thumbnail creation failed:', error);
      throw new Error('Failed to create thumbnail');
    }
  }

  /**
   * Progressive image loading - create multiple sizes
   */
  static async createProgressiveImages(
    imageUri: string
  ): Promise<{ thumbnail: string; medium: string; full: string }> {
    try {
      const [thumbnail, medium, full] = await Promise.all([
        this.optimizeForUpload(imageUri, { maxWidth: 200, maxHeight: 200, quality: 0.6 }),
        this.optimizeForUpload(imageUri, { maxWidth: 512, maxHeight: 512, quality: 0.7 }),
        this.optimizeForUpload(imageUri, { maxWidth: 1024, maxHeight: 1024, quality: 0.8 }),
      ]);

      return {
        thumbnail: thumbnail.uri,
        medium: medium.uri,
        full: full.uri,
      };
    } catch (error) {
      console.error('Progressive image creation failed:', error);
      throw new Error('Failed to create progressive images');
    }
  }

  /**
   * Get image dimensions without loading full image
   */
  private static async getImageDimensions(uri: string): Promise<{ width: number; height: number }> {
    // Use a minimal manipulation to get dimensions
    const result = await ImageManipulator.manipulateAsync(uri, [], {});
    return { width: result.width, height: result.height };
  }

  /**
   * Calculate optimal dimensions maintaining aspect ratio
   */
  private static calculateOptimalDimensions(
    originalWidth: number,
    originalHeight: number,
    maxWidth: number,
    maxHeight: number
  ): { width: number; height: number } {
    const aspectRatio = originalWidth / originalHeight;

    let targetWidth = originalWidth;
    let targetHeight = originalHeight;

    // Scale down if needed
    if (targetWidth > maxWidth) {
      targetWidth = maxWidth;
      targetHeight = targetWidth / aspectRatio;
    }

    if (targetHeight > maxHeight) {
      targetHeight = maxHeight;
      targetWidth = targetHeight * aspectRatio;
    }

    return {
      width: Math.round(targetWidth),
      height: Math.round(targetHeight),
    };
  }

  /**
   * Validate image file
   */
  static async validateImage(uri: string): Promise<boolean> {
    try {
      const info = await FileSystem.getInfoAsync(uri);
      
      if (!info.exists) return false;
      
      // Check file size (max 10MB)
      const maxSize = 10 * 1024 * 1024;
      if (info.size && info.size > maxSize) {
        throw new Error('Image file is too large (max 10MB)');
      }

      // Try to get dimensions to validate it's a valid image
      await this.getImageDimensions(uri);
      
      return true;
    } catch (error) {
      console.error('Image validation failed:', error);
      return false;
    }
  }
}
