import { mongoDBService, Report } from '../config/mongodb';
import { FirebaseStorageService } from './firebaseStorageService';

export class MongoStorageService {
  
  /**
   * Initialize MongoDB connection
   */
  static async initialize(): Promise<void> {
    try {
      await mongoDBService.connect();
      console.log('MongoDB storage service initialized');
    } catch (error) {
      console.error('Failed to initialize MongoDB storage service:', error);
      throw error;
    }
  }

  /**
   * Save a new report with image upload to Firebase Storage
   */
  static async saveReport(reportData: {
    userId?: string;
    title: string;
    description: string;
    category: string;
    severity: string;
    location: { latitude: number; longitude: number } | null;
    locationName: string | null;
    imageUri?: string;
    submittedBy?: string;
  }): Promise<string> {
    try {
      const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      let imageUrl: string | undefined;
      
      // Upload image to Firebase Storage if provided
      if (reportData.imageUri) {
        try {
          const uploadResult = await FirebaseStorageService.uploadImage(
            reportData.imageUri,
            'reports',
            `${reportId}_image.jpg`
          );
          imageUrl = uploadResult.url;
        } catch (imageError) {
          console.warn('Failed to upload image, saving report without image:', imageError);
        }
      }

      const report: Omit<Report, '_id'> = {
        id: reportId,
        userId: reportData.userId,
        title: reportData.title,
        description: reportData.description,
        category: reportData.category,
        severity: reportData.severity,
        location: reportData.location,
        locationName: reportData.locationName,
        imageUri: reportData.imageUri,
        imageUrl: imageUrl,
        status: 'Submitted',
        createdAt: new Date().toISOString(),
        submittedBy: reportData.submittedBy
      };

      await mongoDBService.saveReport(report);
      return reportId;
    } catch (error) {
      console.error('Failed to save report:', error);
      throw new Error('Failed to save report');
    }
  }

  /**
   * Get all reports
   */
  static async getAllReports(): Promise<Report[]> {
    try {
      return await mongoDBService.getAllReports();
    } catch (error) {
      console.error('Failed to get all reports:', error);
      return [];
    }
  }

  /**
   * Get report by ID
   */
  static async getReportById(id: string): Promise<Report | null> {
    try {
      return await mongoDBService.getReportById(id);
    } catch (error) {
      console.error('Failed to get report by ID:', error);
      return null;
    }
  }

  /**
   * Get reports by user ID
   */
  static async getReportsByUserId(userId: string): Promise<Report[]> {
    try {
      return await mongoDBService.getReportsByUserId(userId);
    } catch (error) {
      console.error('Failed to get reports by user ID:', error);
      return [];
    }
  }

  /**
   * Update report status
   */
  static async updateReportStatus(id: string, status: string): Promise<boolean> {
    try {
      return await mongoDBService.updateReportStatus(id, status);
    } catch (error) {
      console.error('Failed to update report status:', error);
      return false;
    }
  }

  /**
   * Delete report (also removes image from Firebase Storage)
   */
  static async deleteReport(id: string): Promise<boolean> {
    try {
      // Get report first to check for image
      const report = await mongoDBService.getReportById(id);
      
      if (report && report.imageUrl) {
        try {
          // Extract path from Firebase URL to delete image
          const urlParts = report.imageUrl.split('/');
          const fileName = urlParts[urlParts.length - 1].split('?')[0];
          const imagePath = `reports/${fileName}`;
          await FirebaseStorageService.deleteImage(imagePath);
        } catch (imageError) {
          console.warn('Failed to delete image from Firebase Storage:', imageError);
        }
      }

      return await mongoDBService.deleteReport(id);
    } catch (error) {
      console.error('Failed to delete report:', error);
      return false;
    }
  }

  /**
   * Get reports with location data for map display
   */
  static async getReportsWithLocation(): Promise<Report[]> {
    try {
      return await mongoDBService.getReportsWithLocation();
    } catch (error) {
      console.error('Failed to get reports with location:', error);
      return [];
    }
  }

  /**
   * Search reports by title or description
   */
  static async searchReports(query: string): Promise<Report[]> {
    try {
      const allReports = await mongoDBService.getAllReports();
      const lowercaseQuery = query.toLowerCase();
      
      return allReports.filter(report => 
        report.title.toLowerCase().includes(lowercaseQuery) ||
        report.description.toLowerCase().includes(lowercaseQuery) ||
        report.category.toLowerCase().includes(lowercaseQuery) ||
        report.locationName?.toLowerCase().includes(lowercaseQuery)
      );
    } catch (error) {
      console.error('Failed to search reports:', error);
      return [];
    }
  }

  /**
   * Get reports by status
   */
  static async getReportsByStatus(status: string): Promise<Report[]> {
    try {
      const allReports = await mongoDBService.getAllReports();
      return allReports.filter(report => report.status === status);
    } catch (error) {
      console.error('Failed to get reports by status:', error);
      return [];
    }
  }

  /**
   * Get reports by category
   */
  static async getReportsByCategory(category: string): Promise<Report[]> {
    try {
      const allReports = await mongoDBService.getAllReports();
      return allReports.filter(report => report.category === category);
    } catch (error) {
      console.error('Failed to get reports by category:', error);
      return [];
    }
  }

  /**
   * Get reports statistics
   */
  static async getReportsStats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byCategory: Record<string, number>;
    bySeverity: Record<string, number>;
  }> {
    try {
      const allReports = await mongoDBService.getAllReports();
      
      const stats = {
        total: allReports.length,
        byStatus: {} as Record<string, number>,
        byCategory: {} as Record<string, number>,
        bySeverity: {} as Record<string, number>
      };

      allReports.forEach(report => {
        // Count by status
        stats.byStatus[report.status] = (stats.byStatus[report.status] || 0) + 1;
        
        // Count by category
        stats.byCategory[report.category] = (stats.byCategory[report.category] || 0) + 1;
        
        // Count by severity
        stats.bySeverity[report.severity] = (stats.bySeverity[report.severity] || 0) + 1;
      });

      return stats;
    } catch (error) {
      console.error('Failed to get reports statistics:', error);
      return {
        total: 0,
        byStatus: {},
        byCategory: {},
        bySeverity: {}
      };
    }
  }

  /**
   * Health check for MongoDB connection
   */
  static async healthCheck(): Promise<boolean> {
    try {
      return await mongoDBService.healthCheck();
    } catch (error) {
      console.error('MongoDB health check failed:', error);
      return false;
    }
  }

  /**
   * Cleanup - disconnect from MongoDB
   */
  static async cleanup(): Promise<void> {
    try {
      await mongoDBService.disconnect();
    } catch (error) {
      console.error('Failed to cleanup MongoDB connection:', error);
    }
  }
}
