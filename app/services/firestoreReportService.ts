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
  base64: string; // Full base64 data URL (data:image/jpeg;base64,...)
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  uploadedAt: Date;
  isMain?: boolean;
}

export interface CommunityVerification {
  verifiedBy: string[]; // Array of user IDs who verified this issue
  verificationCount: number;
  isVerified: boolean;
  verifiedAt?: Date;
}

export interface ReportUpvote {
  userId: string;
  userEmail?: string;
  upvotedAt: Date;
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
  department: string; // Government department responsible
  district: string;   // Jharkhand district
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
  assignedTo?: string;
  priority?: number;
  tags?: string[];
  metadata?: Record<string, any>;
  // Community features
  upvotes: ReportUpvote[];
  upvoteCount: number;
  communityVerification: CommunityVerification;
  trackingId?: string; // Unique tracking ID for public reference
}

export interface CreateReportData {
  title?: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  location: ReportLocation;
  department: string;
  district: string;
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
  department?: string;
  district?: string;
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
  district?: string;
  limit?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'priority' | 'upvoteCount';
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

export interface ReportQueryResult {
  reports: Report[];
  lastDoc?: QueryDocumentSnapshot;
  hasMore: boolean;
}

/**
 * Firestore-only Report Service
 * Stores images as base64 strings directly in Firestore documents
 */
export class FirestoreReportService {
  private static readonly COLLECTION_NAME = 'reports';

  /**
   * Create a new report with images stored as base64 in Firestore
   */
  static async createReport(
    data: CreateReportData,
    onProgress?: (step: string, progress: number) => void
  ): Promise<string> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to create reports');
      }

      onProgress?.('Validating data...', 10);

      // Process images to base64
      let processedImages: ReportImage[] = [];
      
      if (data.imageUris && data.imageUris.length > 0) {
        onProgress?.('Processing images...', 30);
        
        const imageResults = await ImageToBase64Service.convertMultipleImages(
          data.imageUris,
          { quality: 0.8, maxWidth: 1920, maxHeight: 1080 },
          (index, total) => {
            const progress = 30 + (index / total) * 40; // 30-70%
            onProgress?.(`Processing image ${index}/${total}...`, progress);
          }
        );

        processedImages = imageResults.map((img, index) => ({
          id: img.id,
          base64: img.base64,
          mimeType: img.mimeType,
          size: img.size,
          width: img.width,
          height: img.height,
          uploadedAt: new Date(),
          isMain: index === 0 // First image is main
        }));
      }

      onProgress?.('Saving to database...', 80);

      // Generate tracking ID
      const trackingId = `RK${Date.now().toString().slice(-6)}-${Math.random().toString(36).substr(2, 3).toUpperCase()}`;

      // Create report document
      const reportData: any = {
        description: data.description,
        category: data.category,
        severity: data.severity,
        status: 'pending',
        location: data.location,
        department: data.department,
        district: data.district,
        images: processedImages,
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
        priority: this.getSeverityPriority(data.severity),
        tags: data.tags || [],
        metadata: data.metadata || {},
        // Community features
        upvotes: [],
        upvoteCount: 0,
        communityVerification: {
          verifiedBy: [],
          verificationCount: 0,
          isVerified: false
        },
        trackingId: trackingId
      };

      // Only include title if it has a value
      if (data.title && data.title.trim()) {
        reportData.title = data.title;
      }

      // Add to Firestore
      const docRef = await addDoc(collection(db, this.COLLECTION_NAME), {
        ...reportData,
        createdAt: Timestamp.fromDate(reportData.createdAt),
        updatedAt: Timestamp.fromDate(reportData.updatedAt),
        images: reportData.images.map((img: ReportImage) => ({
          ...img,
          uploadedAt: Timestamp.fromDate(img.uploadedAt)
        }))
      });

      onProgress?.('Report created successfully!', 100);

      console.log('Report created with ID:', docRef.id);
      return docRef.id;

    } catch (error: any) {
      console.error('Error creating report:', error);
      throw new Error(`Failed to create report: ${error.message}`);
    }
  }

  /**
   * Update an existing report
   */
  static async updateReport(
    reportId: string,
    data: UpdateReportData,
    onProgress?: (step: string, progress: number) => void
  ): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to update reports');
      }

      onProgress?.('Validating update...', 10);

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const existingReport = this.convertDocToReport(reportDoc);

      // Check if user owns the report
      if (existingReport.userId !== auth.currentUser.uid) {
        throw new Error('You can only update your own reports');
      }

      onProgress?.('Processing updates...', 30);

      let updatedImages = existingReport.images;

      // Process new images if provided
      if (data.newImageUris && data.newImageUris.length > 0) {
        onProgress?.('Processing new images...', 50);

        const newImageResults = await ImageToBase64Service.convertMultipleImages(
          data.newImageUris,
          { quality: 0.8, maxWidth: 1920, maxHeight: 1080 },
          (index, total) => {
            const progress = 50 + (index / total) * 30; // 50-80%
            onProgress?.(`Processing image ${index}/${total}...`, progress);
          }
        );

        const newImages: ReportImage[] = newImageResults.map(img => ({
          id: img.id,
          base64: img.base64,
          mimeType: img.mimeType,
          size: img.size,
          width: img.width,
          height: img.height,
          uploadedAt: new Date(),
          isMain: false
        }));

        updatedImages = [...existingReport.images, ...newImages];
      }

      onProgress?.('Saving updates...', 90);

      // Prepare update data
      const updateData: any = {
        ...data,
        updatedAt: Timestamp.fromDate(new Date())
      };

      // Remove newImageUris from update data and add processed images
      delete updateData.newImageUris;
      if (data.newImageUris && data.newImageUris.length > 0) {
        updateData.images = updatedImages.map(img => ({
          ...img,
          uploadedAt: Timestamp.fromDate(img.uploadedAt)
        }));
      }

      // Set resolved date if status changed to resolved
      if (data.status === 'resolved' && existingReport.status !== 'resolved') {
        updateData.resolvedAt = Timestamp.fromDate(new Date());
      }

      await updateDoc(reportRef, updateData);

      onProgress?.('Report updated successfully!', 100);

      console.log('Report updated:', reportId);

    } catch (error: any) {
      console.error('Error updating report:', error);
      throw new Error(`Failed to update report: ${error.message}`);
    }
  }

  /**
   * Delete a report
   */
  static async deleteReport(reportId: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to delete reports');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertDocToReport(reportDoc);

      // Check if user owns the report
      if (report.userId !== auth.currentUser.uid) {
        throw new Error('You can only delete your own reports');
      }

      await deleteDoc(reportRef);

      console.log('Report deleted:', reportId);

    } catch (error: any) {
      console.error('Error deleting report:', error);
      throw new Error(`Failed to delete report: ${error.message}`);
    }
  }

  /**
   * Get a single report by ID
   */
  static async getReport(reportId: string): Promise<Report | null> {
    try {
      const reportDoc = await getDoc(doc(db, this.COLLECTION_NAME, reportId));
      
      if (!reportDoc.exists()) {
        return null;
      }

      return this.convertDocToReport(reportDoc);

    } catch (error: any) {
      console.error('Error getting report:', error);
      throw new Error(`Failed to get report: ${error.message}`);
    }
  }

  /**
   * Get reports with filtering and pagination
   */
  static async getReports(options: ReportQueryOptions = {}): Promise<ReportQueryResult> {
    try {
      const {
        userId,
        category,
        status,
        severity,
        district,
        limit: queryLimit = 20,
        orderBy: orderByField = 'createdAt',
        orderDirection = 'desc',
        startAfter: startAfterDoc
      } = options;

      let q = query(collection(db, this.COLLECTION_NAME));

      // Add filters
      if (userId) {
        q = query(q, where('userId', '==', userId));
      }
      if (category) {
        q = query(q, where('category', '==', category));
      }
      if (status) {
        q = query(q, where('status', '==', status));
      }
      if (severity) {
        q = query(q, where('severity', '==', severity));
      }
      if (district) {
        q = query(q, where('district', '==', district));
      }

      // Add ordering
      q = query(q, orderBy(orderByField, orderDirection));

      // Add pagination
      if (startAfterDoc) {
        q = query(q, startAfter(startAfterDoc));
      }

      q = query(q, limit(queryLimit));

      const querySnapshot = await getDocs(q);
      const reports = querySnapshot.docs.map(doc => this.convertDocToReport(doc));

      const lastDoc = querySnapshot.docs[querySnapshot.docs.length - 1];
      const hasMore = querySnapshot.docs.length === queryLimit;

      return {
        reports,
        lastDoc,
        hasMore
      };

    } catch (error: any) {
      console.error('Error getting reports:', error);
      throw new Error(`Failed to get reports: ${error.message}`);
    }
  }

  /**
   * Get report statistics
   */
  static async getReportStats(userId?: string): Promise<ReportStats> {
    try {
      let q = query(collection(db, this.COLLECTION_NAME));
      
      if (userId) {
        q = query(q, where('userId', '==', userId));
      }

      const querySnapshot = await getDocs(q);
      
      const stats: ReportStats = {
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        rejected: 0,
        byCategory: {},
        bySeverity: {}
      };

      querySnapshot.docs.forEach(doc => {
        const report = this.convertDocToReport(doc);
        stats.total++;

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

    } catch (error: any) {
      console.error('Error getting report stats:', error);
      throw new Error(`Failed to get report stats: ${error.message}`);
    }
  }

  /**
   * Remove a specific image from a report
   */
  static async removeImageFromReport(reportId: string, imageId: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to modify reports');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertDocToReport(reportDoc);

      // Check if user owns the report
      if (report.userId !== auth.currentUser.uid) {
        throw new Error('You can only modify your own reports');
      }

      // Remove the image
      const updatedImages = report.images.filter(img => img.id !== imageId);

      await updateDoc(reportRef, {
        images: updatedImages.map(img => ({
          ...img,
          uploadedAt: Timestamp.fromDate(img.uploadedAt)
        })),
        updatedAt: Timestamp.fromDate(new Date())
      });

      console.log('Image removed from report:', imageId);

    } catch (error: any) {
      console.error('Error removing image from report:', error);
      throw new Error(`Failed to remove image: ${error.message}`);
    }
  }

  /**
   * Convert Firestore document to Report object
   */
  private static convertDocToReport(doc: DocumentSnapshot | QueryDocumentSnapshot): Report {
    const data = doc.data()!;
    
    return {
      id: doc.id,
      title: data.title,
      description: data.description,
      category: data.category,
      severity: data.severity,
      status: data.status,
      location: data.location,
      images: (data.images || []).map((img: any) => ({
        ...img,
        uploadedAt: img.uploadedAt?.toDate() || new Date()
      })),
      userId: data.userId,
      userEmail: data.userEmail,
      department: data.department || '',
      district: data.district || '',
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
      resolvedAt: data.resolvedAt?.toDate(),
      assignedTo: data.assignedTo,
      priority: data.priority,
      tags: data.tags || [],
      metadata: data.metadata || {},
      // Community features
      upvotes: (data.upvotes || []).map((upvote: any) => ({
        ...upvote,
        upvotedAt: upvote.upvotedAt?.toDate() || new Date()
      })),
      upvoteCount: data.upvoteCount || (data.upvotes ? data.upvotes.length : 0),
      communityVerification: {
        verifiedBy: data.communityVerification?.verifiedBy || [],
        verificationCount: data.communityVerification?.verificationCount || 0,
        isVerified: data.communityVerification?.isVerified || false,
        verifiedAt: data.communityVerification?.verifiedAt?.toDate()
      },
      trackingId: data.trackingId
    };
  }

  /**
   * Upvote a report
   */
  static async upvoteReport(reportId: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to upvote reports');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertDocToReport(reportDoc);
      
      // Check if user already upvoted
      const existingUpvote = report.upvotes.find(upvote => upvote.userId === auth.currentUser!.uid);
      if (existingUpvote) {
        throw new Error('You have already upvoted this report');
      }

      // Add upvote
      const newUpvote: ReportUpvote = {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email || undefined,
        upvotedAt: new Date()
      };

      const updatedUpvotes = [...report.upvotes, newUpvote];

      await updateDoc(reportRef, {
        upvotes: updatedUpvotes.map(upvote => ({
          ...upvote,
          upvotedAt: Timestamp.fromDate(upvote.upvotedAt)
        })),
        upvoteCount: updatedUpvotes.length,
        updatedAt: Timestamp.fromDate(new Date())
      });

      console.log('Report upvoted:', reportId);

    } catch (error: any) {
      console.error('Error upvoting report:', error);
      throw new Error(`Failed to upvote report: ${error.message}`);
    }
  }

  /**
   * Remove upvote from a report
   */
  static async removeUpvote(reportId: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to remove upvotes');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertDocToReport(reportDoc);
      
      // Remove user's upvote
      const updatedUpvotes = report.upvotes.filter(upvote => upvote.userId !== auth.currentUser!.uid);

      await updateDoc(reportRef, {
        upvotes: updatedUpvotes.map(upvote => ({
          ...upvote,
          upvotedAt: Timestamp.fromDate(upvote.upvotedAt)
        })),
        upvoteCount: updatedUpvotes.length,
        updatedAt: Timestamp.fromDate(new Date())
      });

      console.log('Upvote removed from report:', reportId);

    } catch (error: any) {
      console.error('Error removing upvote:', error);
      throw new Error(`Failed to remove upvote: ${error.message}`);
    }
  }

  /**
   * Verify a report (community verification)
   */
  static async verifyReport(reportId: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('User must be authenticated to verify reports');
      }

      const reportRef = doc(db, this.COLLECTION_NAME, reportId);
      const reportDoc = await getDoc(reportRef);

      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const report = this.convertDocToReport(reportDoc);
      
      // Check if user already verified
      if (report.communityVerification.verifiedBy.includes(auth.currentUser.uid)) {
        throw new Error('You have already verified this report');
      }

      // Add verification
      const updatedVerifiedBy = [...report.communityVerification.verifiedBy, auth.currentUser.uid];
      const verificationCount = updatedVerifiedBy.length;
      const isVerified = verificationCount >= 3; // Require 3 verifications

      const updateData: any = {
        communityVerification: {
          verifiedBy: updatedVerifiedBy,
          verificationCount: verificationCount,
          isVerified: isVerified
        },
        updatedAt: Timestamp.fromDate(new Date())
      };

      // Only add verifiedAt if the report is verified
      if (isVerified) {
        updateData.communityVerification.verifiedAt = Timestamp.fromDate(new Date());
      }

      await updateDoc(reportRef, updateData);

      console.log('Report verified:', reportId);

    } catch (error: any) {
      console.error('Error verifying report:', error);
      throw new Error(`Failed to verify report: ${error.message}`);
    }
  }

  /**
   * Get reports by district for community page
   */
  static async getReportsByDistrict(district: string, options: Omit<ReportQueryOptions, 'district'> = {}): Promise<ReportQueryResult> {
    return this.getReports({ ...options, district });
  }

  /**
   * Migrate existing reports to include community features
   */
  static async migrateReportsForCommunityFeatures(): Promise<void> {
    try {
      console.log('Starting migration of reports for community features...');
      
      const querySnapshot = await getDocs(collection(db, this.COLLECTION_NAME));
      let migratedCount = 0;
      
      for (const docSnapshot of querySnapshot.docs) {
        const data = docSnapshot.data();
        
        // Check if report already has community features
        if (!data.upvotes || !data.communityVerification) {
          const updateData: any = {};
          
          if (!data.upvotes) {
            updateData.upvotes = [];
            updateData.upvoteCount = 0;
          }
          
          if (!data.communityVerification) {
            updateData.communityVerification = {
              verifiedBy: [],
              verificationCount: 0,
              isVerified: false
            };
          }
          
          if (!data.trackingId) {
            updateData.trackingId = `RK${Date.now().toString().slice(-6)}-${Math.random().toString(36).substr(2, 3).toUpperCase()}`;
          }
          
          if (Object.keys(updateData).length > 0) {
            await updateDoc(doc(db, this.COLLECTION_NAME, docSnapshot.id), updateData);
            migratedCount++;
          }
        }
      }
      
      console.log(`Migration completed. Updated ${migratedCount} reports.`);
    } catch (error: any) {
      console.error('Error during migration:', error);
      throw new Error(`Migration failed: ${error.message}`);
    }
  }

  /**
   * Get priority number from severity
   */
  private static getSeverityPriority(severity: string): number {
    switch (severity) {
      case 'critical': return 1;
      case 'high': return 2;
      case 'medium': return 3;
      case 'low': return 4;
      default: return 3;
    }
  }
}
