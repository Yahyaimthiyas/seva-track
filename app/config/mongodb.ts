// Firebase-backed compatibility layer for MongoDB interfaces
// This maintains backward compatibility while using Firebase as the backend

import { FirebaseReportService, Report as FirebaseReport } from '../services/firebaseReportService';
import { auth } from './firebase';

// Legacy MongoDB-style interfaces for backward compatibility
export interface Report {
  _id?: string;
  id: string;
  userId?: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  location: { latitude: number; longitude: number } | null;
  locationName: string | null;
  imageUri?: string;
  imageUrl?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
  submittedBy?: string;
}

export interface User {
  _id?: string;
  uid: string; // Firebase UID
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: string;
  lastLoginAt?: string;
}

// Mock Collection interface for compatibility
interface Collection<T> {
  find: (query: any) => { sort: (sort: any) => { toArray: () => Promise<T[]> } };
  findOne: (query: any) => Promise<T | null>;
  insertOne: (doc: any) => Promise<{ insertedId: { toString: () => string } }>;
  updateOne: (filter: any, update: any) => Promise<{ modifiedCount: number }>;
  deleteOne: (filter: any) => Promise<{ deletedCount: number }>;
}

/**
 * Firebase-backed service that maintains MongoDB interface compatibility
 * This allows existing code to work while using Firebase as the backend
 */
class MongoDBCompatibilityService {
  private isConnected = false;

  async connect(): Promise<void> {
    // Firebase is always "connected" if properly configured
    this.isConnected = true;
    console.log('MongoDB compatibility layer initialized with Firebase backend');
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
    console.log('MongoDB compatibility layer disconnected');
  }

  private async ensureConnection(): Promise<void> {
    if (!this.isConnected) {
      await this.connect();
    }
  }

  // Convert Firebase report to MongoDB-style report
  private convertFirebaseToMongoDB(firebaseReport: FirebaseReport): Report {
    return {
      _id: firebaseReport.id,
      id: firebaseReport.id || '',
      userId: firebaseReport.userId,
      title: firebaseReport.title,
      description: firebaseReport.description,
      category: firebaseReport.category,
      severity: firebaseReport.severity,
      location: firebaseReport.location ? {
        latitude: firebaseReport.location.latitude,
        longitude: firebaseReport.location.longitude
      } : null,
      locationName: firebaseReport.location?.address || null,
      imageUrl: firebaseReport.images.length > 0 ? firebaseReport.images[0].url : undefined,
      imageUri: firebaseReport.images.length > 0 ? firebaseReport.images[0].url : undefined,
      status: firebaseReport.status,
      createdAt: firebaseReport.createdAt.toISOString(),
      updatedAt: firebaseReport.updatedAt.toISOString(),
      submittedBy: firebaseReport.userEmail
    };
  }

  // Reports Collection Methods
  async getReportsCollection(): Promise<Collection<Report>> {
    await this.ensureConnection();
    
    // Return a mock collection that uses Firebase under the hood
    return {
      find: (query: any) => ({
        sort: (sort: any) => ({
          toArray: async () => {
            try {
              const result = await FirebaseReportService.getReports({
                userId: query.userId,
                limit: 100 // Default limit
              });
              return result.reports.map(r => this.convertFirebaseToMongoDB(r));
            } catch (error) {
              console.error('Error in compatibility layer find:', error);
              return [];
            }
          }
        })
      }),
      findOne: async (query: any) => {
        try {
          if (query.id) {
            const report = await FirebaseReportService.getReport(query.id);
            return report ? this.convertFirebaseToMongoDB(report) : null;
          }
          return null;
        } catch (error) {
          console.error('Error in compatibility layer findOne:', error);
          return null;
        }
      },
      insertOne: async (doc: any) => {
        try {
          const reportId = await FirebaseReportService.createReport({
            title: doc.title,
            description: doc.description,
            category: doc.category,
            severity: doc.severity as any,
            location: doc.location ? {
              latitude: doc.location.latitude,
              longitude: doc.location.longitude,
              address: doc.locationName || undefined
            } : { latitude: 0, longitude: 0 },
            imageUris: doc.imageUri ? [doc.imageUri] : [],
            tags: [doc.category]
          });
          return { insertedId: { toString: () => reportId } };
        } catch (error) {
          console.error('Error in compatibility layer insertOne:', error);
          throw error;
        }
      },
      updateOne: async (filter: any, update: any) => {
        try {
          if (filter.id && update.$set) {
            await FirebaseReportService.updateReport(filter.id, {
              status: update.$set.status as any
            });
            return { modifiedCount: 1 };
          }
          return { modifiedCount: 0 };
        } catch (error) {
          console.error('Error in compatibility layer updateOne:', error);
          return { modifiedCount: 0 };
        }
      },
      deleteOne: async (filter: any) => {
        try {
          if (filter.id) {
            await FirebaseReportService.deleteReport(filter.id);
            return { deletedCount: 1 };
          }
          return { deletedCount: 0 };
        } catch (error) {
          console.error('Error in compatibility layer deleteOne:', error);
          return { deletedCount: 0 };
        }
      }
    };
  }

  async saveReport(report: Omit<Report, '_id'>): Promise<string> {
    try {
      const reportId = await FirebaseReportService.createReport({
        title: report.title,
        description: report.description,
        category: report.category,
        severity: report.severity as any,
        location: report.location ? {
          latitude: report.location.latitude,
          longitude: report.location.longitude,
          address: report.locationName || undefined
        } : { latitude: 0, longitude: 0 },
        imageUris: report.imageUri ? [report.imageUri] : [],
        tags: [report.category]
      });
      return reportId;
    } catch (error) {
      console.error('Failed to save report via compatibility layer:', error);
      throw new Error('Failed to save report');
    }
  }

  async getAllReports(): Promise<Report[]> {
    try {
      const result = await FirebaseReportService.getReports({ limit: 100 });
      return result.reports.map(r => this.convertFirebaseToMongoDB(r));
    } catch (error) {
      console.error('Failed to get reports via compatibility layer:', error);
      return [];
    }
  }

  async getReportById(id: string): Promise<Report | null> {
    try {
      const report = await FirebaseReportService.getReport(id);
      return report ? this.convertFirebaseToMongoDB(report) : null;
    } catch (error) {
      console.error('Failed to get report by id via compatibility layer:', error);
      return null;
    }
  }

  async getReportsByUserId(userId: string): Promise<Report[]> {
    try {
      const result = await FirebaseReportService.getReports({ userId, limit: 100 });
      return result.reports.map(r => this.convertFirebaseToMongoDB(r));
    } catch (error) {
      console.error('Failed to get reports by user id via compatibility layer:', error);
      return [];
    }
  }

  async updateReportStatus(id: string, status: string): Promise<boolean> {
    try {
      await FirebaseReportService.updateReport(id, { status: status as any });
      return true;
    } catch (error) {
      console.error('Failed to update report status via compatibility layer:', error);
      return false;
    }
  }

  async deleteReport(id: string): Promise<boolean> {
    try {
      await FirebaseReportService.deleteReport(id);
      return true;
    } catch (error) {
      console.error('Failed to delete report via compatibility layer:', error);
      return false;
    }
  }

  async getReportsWithLocation(): Promise<Report[]> {
    try {
      const result = await FirebaseReportService.getReports({ limit: 100 });
      return result.reports
        .filter(r => r.location && r.location.latitude && r.location.longitude)
        .map(r => this.convertFirebaseToMongoDB(r));
    } catch (error) {
      console.error('Failed to get reports with location via compatibility layer:', error);
      return [];
    }
  }

  // Users Collection Methods - Simplified for Firebase Auth
  async getUsersCollection(): Promise<Collection<User>> {
    await this.ensureConnection();
    
    return {
      find: () => ({ sort: () => ({ toArray: async () => [] }) }),
      findOne: async (query: any) => {
        const user = auth.currentUser;
        if (user && query.uid === user.uid) {
          return {
            _id: user.uid,
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || undefined,
            photoURL: user.photoURL || undefined,
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString()
          };
        }
        return null;
      },
      insertOne: async () => ({ insertedId: { toString: () => auth.currentUser?.uid || '' } }),
      updateOne: async () => ({ modifiedCount: 1 }),
      deleteOne: async () => ({ deletedCount: 1 })
    };
  }

  async saveUser(user: Omit<User, '_id'>): Promise<string> {
    // Firebase Auth handles user management
    console.log('User save handled by Firebase Auth:', user.uid);
    return user.uid;
  }

  async getUserByUid(uid: string): Promise<User | null> {
    const user = auth.currentUser;
    if (user && user.uid === uid) {
      return {
        _id: user.uid,
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || undefined,
        photoURL: user.photoURL || undefined,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString()
      };
    }
    return null;
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Check if Firebase is available
      return auth !== undefined;
    } catch (error) {
      console.error('Firebase compatibility layer health check failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const mongoDBService = new MongoDBCompatibilityService();
export default mongoDBService;
