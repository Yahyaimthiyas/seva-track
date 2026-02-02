import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  startAfter,
  Timestamp,
  DocumentSnapshot,
  QueryDocumentSnapshot
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { ImageToBase64Service, ProcessedImage } from './imageToBase64Service';

export interface ReportLocation {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface ReportImage {
  id: string;
  base64: string; // Store image as base64 string
  mimeType: string; // e.g., 'image/jpeg'
  size: number;
  uploadedAt: Date;
  isMain?: boolean;
  width?: number;
  height?: number;
}

export interface Report {
  id?: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'in_progress' | 'resolved' | 'rejected';
  location: ReportLocation;
  images: ReportImage[];
  userId: string;
  userEmail?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
  assignedTo?: string;
  priority?: number;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface CreateReportData {
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  location: ReportLocation;
  imageUris?: string[]; // Local image URIs to convert to base64
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface UpdateReportData {
  title?: string;
  description?: string;
  category?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'pending' | 'in_progress' | 'resolved' | 'rejected';
  location?: ReportLocation;
  tags?: string[];
  assignedTo?: string;
  priority?: number;
  metadata?: Record<string, any>;
  newImageUris?: string[]; // New images to add as base64
}

export interface ReportQueryOptions {
  userId?: string;
  category?: string;
  status?: string;
  severity?: string;
  limit?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'priority';
  orderDirection?: 'asc' | 'desc';
  startAfter?: DocumentSnapshot;
}

export interface ReportStats {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  rejected: number;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
}

/**
 * Comprehensive Firebase service for managing reports with images
 */
export class FirebaseReportService {
  private static readonly COLLECTION_NAME = 'reports';
  private static readonly STORAGE_FOLDER = 'reports';

  /**
   * Create a new report with images
   */
  static async createReport(
    reportData: CreateReportData,
    onImageUploadProgress?: (index: number, progress: UploadProgress) => void
  ): Promise<string> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated to create a report');
      }

      // Upload images first if provided
      let images: ReportImage[] = [];
      if (reportData.imageUris && reportData.imageUris.length > 0) {
        const uploadResults = await FirebaseStorageService.uploadMultipleImages(
          reportData.imageUris,
          this.STORAGE_FOLDER,
          onImageUploadProgress
        );

        images = uploadResults.map((result, index) => ({
          id: `img_${Date.now()}_${index}`,
          url: result.url,
          path: result.path,
          size: result.size,
          uploadedAt: new Date(),
          isMain: index === 0 // First image is the main image
        }));
      }

      // Prepare report document
      const report: Omit<Report, 'id'> = {
        title: reportData.title,
        description: reportData.description,
        category: reportData.category,
        severity: reportData.severity,
        status: 'pending',
        location: reportData.location,
        images,
        userId: user.uid,
        userEmail: user.email || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
        tags: reportData.tags || [],
        metadata: reportData.metadata || {}
      };

      // Save to Firestore
      const docRef = await addDoc(collection(db, this.COLLECTION_NAME), {
        ...report,
        createdAt: Timestamp.fromDate(report.createdAt),
        updatedAt: Timestamp.fromDate(report.updatedAt)
      });

      console.log('Report created successfully:', docRef.id);
      return docRef.id;

    } catch (error) {
      console.error('Error creating report:', error);
      throw new Error(`Failed to create report: ${error.message}`);
    }
  }

  /**
   * Update an existing report
   */
  static async updateReport(
    reportId: string, 
    updateData: UpdateReportData,
    newImageUris?: string[],
    onImageUploadProgress?: (index: number, progress: UploadProgress) => void
  ): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated to update a report');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const existingReport = this.convertFirestoreDoc(reportDoc);

      // Check if user owns the report or has admin privileges
      if (existingReport.userId !== user.uid) {
        // Add admin check here if needed
        throw new Error('Unauthorized to update this report');
      }

      // Handle new image uploads
      let newImages: ReportImage[] = [];
      if (newImageUris && newImageUris.length > 0) {
        const uploadResults = await FirebaseStorageService.uploadMultipleImages(
          newImageUris,
          this.STORAGE_FOLDER,
          onImageUploadProgress
        );

        newImages = uploadResults.map((result, index) => ({
          id: `img_${Date.now()}_${index}`,
          url: result.url,
          path: result.path,
          size: result.size,
          uploadedAt: new Date(),
          isMain: existingReport.images.length === 0 && index === 0
        }));
      }

      // Prepare update data
      const updatePayload: any = {
        ...updateData,
        updatedAt: Timestamp.fromDate(new Date())
      };

      // Add new images to existing ones
      if (newImages.length > 0) {
        updatePayload.images = [...existingReport.images, ...newImages];
      }

      // Set resolved date if status is being changed to resolved
      if (updateData.status === 'resolved' && existingReport.status !== 'resolved') {
        updatePayload.resolvedAt = Timestamp.fromDate(new Date());
      }

      await updateDoc(reportRef, updatePayload);
      console.log('Report updated successfully:', reportId);

    } catch (error) {
      console.error('Error updating report:', error);
      throw new Error(`Failed to update report: ${error.message}`);
    }
  }

  /**
   * Delete a report and its images
   */
  static async deleteReport(reportId: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated to delete a report');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertFirestoreDoc(reportDoc);

      // Check if user owns the report or has admin privileges
      if (report.userId !== user.uid) {
        // Add admin check here if needed
        throw new Error('Unauthorized to delete this report');
      }

      // Delete all associated images from storage
      for (const image of report.images) {
        try {
          await FirebaseStorageService.deleteImage(image.path);
        } catch (imageError) {
          console.warn('Failed to delete image:', image.path, imageError);
        }
      }

      // Delete the report document
      await deleteDoc(reportRef);
      console.log('Report deleted successfully:', reportId);

    } catch (error) {
      console.error('Error deleting report:', error);
      throw new Error(`Failed to delete report: ${error.message}`);
    }
  }

  /**
   * Get a single report by ID
   */
  static async getReport(reportId: string): Promise<Report | null> {
    try {
      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        return null;
      }

      return this.convertFirestoreDoc(reportDoc);

    } catch (error) {
      console.error('Error getting report:', error);
      throw new Error(`Failed to get report: ${error.message}`);
    }
  }

  /**
   * Query reports with various filters
   */
  static async getReports(options: ReportQueryOptions = {}): Promise<{
    reports: Report[];
    lastDoc?: DocumentSnapshot;
    hasMore: boolean;
  }> {
    try {
      let q = query(collection(db, this.COLLECTION_NAME));

      // Apply filters
      if (options.userId) {
        q = query(q, where('userId', '==', options.userId));
      }
      if (options.category) {
        q = query(q, where('category', '==', options.category));
      }
      if (options.status) {
        q = query(q, where('status', '==', options.status));
      }
      if (options.severity) {
        q = query(q, where('severity', '==', options.severity));
      }

      // Apply ordering
      const orderField = options.orderBy || 'createdAt';
      const orderDirection = options.orderDirection || 'desc';
      q = query(q, orderBy(orderField, orderDirection));

      // Apply pagination
      if (options.startAfter) {
        q = query(q, startAfter(options.startAfter));
      }

      const limitCount = options.limit || 20;
      q = query(q, limit(limitCount));

      const snapshot = await getDocs(q);
      const reports = snapshot.docs.map(doc => this.convertFirestoreDoc(doc));
      const lastDoc = snapshot.docs[snapshot.docs.length - 1];
      const hasMore = snapshot.docs.length === limitCount;

      return {
        reports,
        lastDoc,
        hasMore
      };

    } catch (error) {
      console.error('Error querying reports:', error);
      throw new Error(`Failed to query reports: ${error.message}`);
    }
  }

  /**
   * Get reports statistics
   */
  static async getReportStats(userId?: string): Promise<ReportStats> {
    try {
      let q = query(collection(db, this.COLLECTION_NAME));
      
      if (userId) {
        q = query(q, where('userId', '==', userId));
      }

      const snapshot = await getDocs(q);
      const reports = snapshot.docs.map(doc => this.convertFirestoreDoc(doc));

      const stats: ReportStats = {
        total: reports.length,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        rejected: 0,
        byCategory: {},
        bySeverity: {}
      };

      reports.forEach(report => {
        // Count by status
        switch (report.status) {
          case 'pending':
            stats.pending++;
            break;
          case 'in_progress':
            stats.inProgress++;
            break;
          case 'resolved':
            stats.resolved++;
            break;
          case 'rejected':
            stats.rejected++;
            break;
        }

        // Count by category
        stats.byCategory[report.category] = (stats.byCategory[report.category] || 0) + 1;

        // Count by severity
        stats.bySeverity[report.severity] = (stats.bySeverity[report.severity] || 0) + 1;
      });

      return stats;

    } catch (error) {
      console.error('Error getting report stats:', error);
      throw new Error(`Failed to get report stats: ${error.message}`);
    }
  }

  /**
   * Remove an image from a report
   */
  static async removeImageFromReport(reportId: string, imageId: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertFirestoreDoc(reportDoc);

      // Check authorization
      if (report.userId !== user.uid) {
        throw new Error('Unauthorized to modify this report');
      }

      // Find and remove the image
      const imageToRemove = report.images.find(img => img.id === imageId);
      if (!imageToRemove) {
        throw new Error('Image not found in report');
      }

      // Delete from storage
      await FirebaseStorageService.deleteImage(imageToRemove.path);

      // Update report document
      const updatedImages = report.images.filter(img => img.id !== imageId);
      await updateDoc(reportRef, {
        images: updatedImages,
        updatedAt: Timestamp.fromDate(new Date())
      });

      console.log('Image removed from report successfully');

    } catch (error) {
      console.error('Error removing image from report:', error);
      throw new Error(`Failed to remove image: ${error.message}`);
    }
  }

  /**
   * Convert Firestore document to Report object
   */
  private static convertFirestoreDoc(doc: QueryDocumentSnapshot | DocumentSnapshot): Report {
    const data = doc.data()!;
    return {
      id: doc.id,
      title: data.title,
      description: data.description,
      category: data.category,
      severity: data.severity,
      status: data.status,
      location: data.location,
      images: data.images || [],
      userId: data.userId,
      userEmail: data.userEmail,
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
      resolvedAt: data.resolvedAt?.toDate(),
      assignedTo: data.assignedTo,
      priority: data.priority,
      tags: data.tags || [],
      metadata: data.metadata || {}
    };
  }
}
