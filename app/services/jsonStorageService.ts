import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';

interface Report {
  id: string;
  userId?: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  location: { latitude: number; longitude: number } | null;
  locationName: string | null;
  imageUri?: string;
  status: string;
  createdAt: string;
  submittedBy?: string;
}

export class JsonStorageService {
  private static readonly REPORTS_KEY = 'sevatrack_reports';
  private static readonly IMAGES_DIR = FileSystem.documentDirectory + 'sevatrack_images/';
  private static readonly MAX_STORAGE_SIZE = 5 * 1024 * 1024; // 5MB limit
  private static readonly MAX_REPORTS_COUNT = 100; // Limit number of reports

  static async initializeStorage() {
    try {
      // Ensure images directory exists
      const dirInfo = await FileSystem.getInfoAsync(this.IMAGES_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(this.IMAGES_DIR, { intermediates: true });
      }
    } catch (error) {
      console.error('Failed to initialize storage:', error);
    }
  }

  static async saveImage(imageUri: string, reportId: string): Promise<string> {
    try {
      await this.initializeStorage();
      
      const fileName = `${reportId}_${Date.now()}.jpg`;
      const newPath = this.IMAGES_DIR + fileName;
      
      // Copy image to app's document directory
      await FileSystem.copyAsync({
        from: imageUri,
        to: newPath,
      });
      
      return newPath;
    } catch (error) {
      console.error('Failed to save image:', error);
      throw new Error('Failed to save image locally');
    }
  }

  // Check storage size and clean up if necessary
  private static async checkAndCleanStorage(reports: Report[]): Promise<Report[]> {
    try {
      const dataString = JSON.stringify(reports);
      const dataSize = new Blob([dataString]).size;
      
      // If data is too large or too many reports, remove oldest ones
      if (dataSize > this.MAX_STORAGE_SIZE || reports.length > this.MAX_REPORTS_COUNT) {
        console.log(`Storage cleanup needed. Size: ${dataSize} bytes, Count: ${reports.length}`);
        
        // Sort by creation date and keep only the most recent reports
        const sortedReports = reports
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, Math.floor(this.MAX_REPORTS_COUNT * 0.8)); // Keep 80% of max
        
        console.log(`Cleaned up storage. New count: ${sortedReports.length}`);
        return sortedReports;
      }
      
      return reports;
    } catch (error) {
      console.error('Error checking storage size:', error);
      return reports;
    }
  }

  static async saveReport(report: Omit<Report, 'id'>): Promise<string> {
    try {
      const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const newReport: Report = {
        ...report,
        id: reportId,
      };

      // Get existing reports
      let existingReports = await this.getAllReports();
      
      // Add new report
      let updatedReports = [...existingReports, newReport];
      
      // Check and clean storage if necessary
      updatedReports = await this.checkAndCleanStorage(updatedReports);
      
      // Save to AsyncStorage with error handling for large data
      try {
        await AsyncStorage.setItem(this.REPORTS_KEY, JSON.stringify(updatedReports));
      } catch (storageError: any) {
        if (storageError.message?.includes('Row too big') || storageError.message?.includes('quota')) {
          console.log('Storage quota exceeded, performing aggressive cleanup...');
          
          // More aggressive cleanup - keep only last 20 reports
          updatedReports = updatedReports
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 20);
          
          await AsyncStorage.setItem(this.REPORTS_KEY, JSON.stringify(updatedReports));
        } else {
          throw storageError;
        }
      }
      
      return reportId;
    } catch (error) {
      console.error('Failed to save report:', error);
      throw new Error('Failed to save report locally');
    }
  }

  static async getAllReports(): Promise<Report[]> {
    try {
      const reportsJson = await AsyncStorage.getItem(this.REPORTS_KEY);
      if (!reportsJson) {
        return [];
      }
      return JSON.parse(reportsJson);
    } catch (error) {
      console.error('Failed to get reports:', error);
      return [];
    }
  }

  static async getReportById(id: string): Promise<Report | null> {
    try {
      const reports = await this.getAllReports();
      return reports.find(report => report.id === id) || null;
    } catch (error) {
      console.error('Failed to get report by id:', error);
      return null;
    }
  }

  static async getReportsByUserId(userId: string): Promise<Report[]> {
    try {
      const reports = await this.getAllReports();
      return reports.filter(report => report.userId === userId);
    } catch (error) {
      console.error('Failed to get reports by user id:', error);
      return [];
    }
  }

  static async updateReportStatus(id: string, status: string): Promise<boolean> {
    try {
      const reports = await this.getAllReports();
      const reportIndex = reports.findIndex(report => report.id === id);
      
      if (reportIndex === -1) {
        return false;
      }
      
      reports[reportIndex].status = status;
      await AsyncStorage.setItem(this.REPORTS_KEY, JSON.stringify(reports));
      
      return true;
    } catch (error) {
      console.error('Failed to update report status:', error);
      return false;
    }
  }

  static async deleteReport(id: string): Promise<boolean> {
    try {
      const reports = await this.getAllReports();
      const reportIndex = reports.findIndex(report => report.id === id);
      
      if (reportIndex === -1) {
        return false;
      }
      
      // Delete associated image if exists
      const report = reports[reportIndex];
      if (report.imageUri && report.imageUri.startsWith(this.IMAGES_DIR)) {
        try {
          await FileSystem.deleteAsync(report.imageUri);
        } catch (imageError) {
          console.warn('Failed to delete image file:', imageError);
        }
      }
      
      // Remove report from array
      reports.splice(reportIndex, 1);
      await AsyncStorage.setItem(this.REPORTS_KEY, JSON.stringify(reports));
      
      return true;
    } catch (error) {
      console.error('Failed to delete report:', error);
      return false;
    }
  }

  static async clearAllReports(): Promise<boolean> {
    try {
      await AsyncStorage.removeItem(this.REPORTS_KEY);
      
      // Clear images directory
      try {
        const dirInfo = await FileSystem.getInfoAsync(this.IMAGES_DIR);
        if (dirInfo.exists) {
          await FileSystem.deleteAsync(this.IMAGES_DIR);
          await FileSystem.makeDirectoryAsync(this.IMAGES_DIR, { intermediates: true });
        }
      } catch (imageError) {
        console.warn('Failed to clear images directory:', imageError);
      }
      
      return true;
    } catch (error) {
      console.error('Failed to clear all reports:', error);
      return false;
    }
  }

  // Utility method to get reports with location data for map display
  static async getReportsWithLocation(): Promise<Report[]> {
    try {
      const reports = await this.getAllReports();
      return reports.filter(report => report.location && report.location.latitude && report.location.longitude);
    } catch (error) {
      console.error('Failed to get reports with location:', error);
      return [];
    }
  }
}

export default JsonStorageService;
