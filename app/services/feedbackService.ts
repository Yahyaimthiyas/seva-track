import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit,
  Timestamp,
  DocumentSnapshot,
  QueryDocumentSnapshot,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

export interface ReportFeedback {
  id?: string;
  reportId: string;
  userId: string;
  userEmail?: string;
  rating: number; // 1-5 stars
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  isAnonymous?: boolean;
  helpfulCount?: number;
  reportCategory?: string;
  reportTitle?: string;
  department?: string;
}

export interface CreateFeedbackData {
  reportId: string;
  rating: number;
  comment: string;
  isAnonymous?: boolean;
}

export interface FeedbackStats {
  totalFeedbacks: number;
  averageRating: number;
  ratingDistribution: { [key: number]: number };
  byDepartment: { [key: string]: { count: number; averageRating: number } };
  byCategory: { [key: string]: { count: number; averageRating: number } };
  recentFeedbacks: ReportFeedback[];
  topRatedReports: Array<{
    reportId: string;
    reportTitle: string;
    averageRating: number;
    feedbackCount: number;
  }>;
}

export interface FeedbackQueryOptions {
  reportId?: string;
  userId?: string;
  department?: string;
  category?: string;
  minRating?: number;
  maxRating?: number;
  limit?: number;
  orderBy?: 'createdAt' | 'rating' | 'helpfulCount';
  orderDirection?: 'asc' | 'desc';
}

/**
 * Comprehensive Firebase service for managing report feedback
 */
export class FeedbackService {
  private static readonly COLLECTION_NAME = 'reportFeedbacks';
  private static readonly REPORTS_COLLECTION = 'reports';

  /**
   * Create new feedback for a resolved report
   */
  static async createFeedback(feedbackData: CreateFeedbackData): Promise<string> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated to provide feedback');
      }

      // Verify the report exists and is resolved
      const reportRef = doc(db, this.REPORTS_COLLECTION, feedbackData.reportId);
      const reportDoc = await getDoc(reportRef);
      
      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const reportData = reportDoc.data();
      if (reportData.status !== 'resolved') {
        throw new Error('Feedback can only be provided for resolved reports');
      }

      // Check if user already provided feedback for this report
      const existingFeedback = await this.getUserFeedbackForReport(feedbackData.reportId, user.uid);
      if (existingFeedback) {
        throw new Error('You have already provided feedback for this report');
      }

      // Validate rating
      if (feedbackData.rating < 1 || feedbackData.rating > 5) {
        throw new Error('Rating must be between 1 and 5');
      }

      // Prepare feedback document
      const feedback: Omit<ReportFeedback, 'id'> = {
        reportId: feedbackData.reportId,
        userId: user.uid,
        userEmail: feedbackData.isAnonymous ? undefined : (user.email || undefined),
        rating: feedbackData.rating,
        comment: feedbackData.comment.trim(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isAnonymous: feedbackData.isAnonymous || false,
        helpfulCount: 0,
        reportCategory: reportData.category,
        reportTitle: reportData.title,
        department: this.getDepartmentFromCategory(reportData.category)
      };

      // Save to Firestore
      const docRef = await addDoc(collection(db, this.COLLECTION_NAME), {
        ...feedback,
        createdAt: Timestamp.fromDate(feedback.createdAt),
        updatedAt: Timestamp.fromDate(feedback.updatedAt)
      });

      console.log('Feedback created successfully:', docRef.id);
      return docRef.id;

    } catch (error) {
      console.error('Error creating feedback:', error);
      throw new Error(`Failed to create feedback: ${error.message}`);
    }
  }

  /**
   * Update existing feedback
   */
  static async updateFeedback(
    feedbackId: string, 
    updateData: { rating?: number; comment?: string; isAnonymous?: boolean }
  ): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated to update feedback');
      }

      const feedbackRef = doc(db, this.COLLECTION_NAME, feedbackId);
      const feedbackDoc = await getDoc(feedbackRef);

      if (!feedbackDoc.exists()) {
        throw new Error('Feedback not found');
      }

      const existingFeedback = this.convertFirestoreDoc(feedbackDoc);

      // Check if user owns the feedback
      if (existingFeedback.userId !== user.uid) {
        throw new Error('Unauthorized to update this feedback');
      }

      // Validate rating if provided
      if (updateData.rating && (updateData.rating < 1 || updateData.rating > 5)) {
        throw new Error('Rating must be between 1 and 5');
      }

      // Prepare update data
      const updatePayload: any = {
        ...updateData,
        updatedAt: Timestamp.fromDate(new Date())
      };

      // Update anonymous email visibility
      if (updateData.isAnonymous !== undefined) {
        updatePayload.userEmail = updateData.isAnonymous ? null : (user.email || undefined);
      }

      await updateDoc(feedbackRef, updatePayload);
      console.log('Feedback updated successfully:', feedbackId);

    } catch (error) {
      console.error('Error updating feedback:', error);
      throw new Error(`Failed to update feedback: ${error.message}`);
    }
  }

  /**
   * Get feedback for a specific report
   */
  static async getReportFeedbacks(reportId: string): Promise<ReportFeedback[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION_NAME),
        where('reportId', '==', reportId),
        orderBy('createdAt', 'desc')
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => this.convertFirestoreDoc(doc));

    } catch (error) {
      console.error('Error getting report feedbacks:', error);
      throw new Error(`Failed to get report feedbacks: ${error.message}`);
    }
  }

  /**
   * Get user's feedback for a specific report
   */
  static async getUserFeedbackForReport(reportId: string, userId: string): Promise<ReportFeedback | null> {
    try {
      const q = query(
        collection(db, this.COLLECTION_NAME),
        where('reportId', '==', reportId),
        where('userId', '==', userId),
        limit(1)
      );

      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        return null;
      }

      return this.convertFirestoreDoc(snapshot.docs[0]);

    } catch (error) {
      console.error('Error getting user feedback for report:', error);
      return null;
    }
  }

  /**
   * Get all feedbacks with filters
   */
  static async getFeedbacks(options: FeedbackQueryOptions = {}): Promise<ReportFeedback[]> {
    try {
      let q = query(collection(db, this.COLLECTION_NAME));

      // Apply filters
      if (options.reportId) {
        q = query(q, where('reportId', '==', options.reportId));
      }
      if (options.userId) {
        q = query(q, where('userId', '==', options.userId));
      }
      if (options.department) {
        q = query(q, where('department', '==', options.department));
      }
      if (options.category) {
        q = query(q, where('reportCategory', '==', options.category));
      }
      if (options.minRating) {
        q = query(q, where('rating', '>=', options.minRating));
      }
      if (options.maxRating) {
        q = query(q, where('rating', '<=', options.maxRating));
      }

      // Apply ordering
      const orderField = options.orderBy || 'createdAt';
      const orderDirection = options.orderDirection || 'desc';
      q = query(q, orderBy(orderField, orderDirection));

      // Apply limit
      if (options.limit) {
        q = query(q, limit(options.limit));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => this.convertFirestoreDoc(doc));

    } catch (error) {
      console.error('Error querying feedbacks:', error);
      throw new Error(`Failed to query feedbacks: ${error.message}`);
    }
  }

  /**
   * Get comprehensive feedback statistics
   */
  static async getFeedbackStats(): Promise<FeedbackStats> {
    try {
      const allFeedbacks = await this.getFeedbacks();

      const stats: FeedbackStats = {
        totalFeedbacks: allFeedbacks.length,
        averageRating: 0,
        ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        byDepartment: {},
        byCategory: {},
        recentFeedbacks: [],
        topRatedReports: []
      };

      if (allFeedbacks.length === 0) {
        return stats;
      }

      // Calculate average rating and distribution
      let totalRating = 0;
      allFeedbacks.forEach(feedback => {
        totalRating += feedback.rating;
        stats.ratingDistribution[feedback.rating]++;

        // Group by department
        const dept = feedback.department || 'Other';
        if (!stats.byDepartment[dept]) {
          stats.byDepartment[dept] = { count: 0, averageRating: 0 };
        }
        stats.byDepartment[dept].count++;

        // Group by category
        const category = feedback.reportCategory || 'Other';
        if (!stats.byCategory[category]) {
          stats.byCategory[category] = { count: 0, averageRating: 0 };
        }
        stats.byCategory[category].count++;
      });

      stats.averageRating = totalRating / allFeedbacks.length;

      // Calculate department averages
      Object.keys(stats.byDepartment).forEach(dept => {
        const deptFeedbacks = allFeedbacks.filter(f => (f.department || 'Other') === dept);
        const deptTotal = deptFeedbacks.reduce((sum, f) => sum + f.rating, 0);
        stats.byDepartment[dept].averageRating = deptTotal / deptFeedbacks.length;
      });

      // Calculate category averages
      Object.keys(stats.byCategory).forEach(category => {
        const categoryFeedbacks = allFeedbacks.filter(f => (f.reportCategory || 'Other') === category);
        const categoryTotal = categoryFeedbacks.reduce((sum, f) => sum + f.rating, 0);
        stats.byCategory[category].averageRating = categoryTotal / categoryFeedbacks.length;
      });

      // Get recent feedbacks (last 10)
      stats.recentFeedbacks = allFeedbacks
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 10);

      // Calculate top-rated reports
      const reportRatings: { [reportId: string]: { ratings: number[]; title: string } } = {};
      allFeedbacks.forEach(feedback => {
        if (!reportRatings[feedback.reportId]) {
          reportRatings[feedback.reportId] = { 
            ratings: [], 
            title: feedback.reportTitle || 'Unknown Report' 
          };
        }
        reportRatings[feedback.reportId].ratings.push(feedback.rating);
      });

      stats.topRatedReports = Object.entries(reportRatings)
        .map(([reportId, data]) => ({
          reportId,
          reportTitle: data.title,
          averageRating: data.ratings.reduce((sum, rating) => sum + rating, 0) / data.ratings.length,
          feedbackCount: data.ratings.length
        }))
        .filter(report => report.feedbackCount >= 2) // Only include reports with at least 2 feedbacks
        .sort((a, b) => b.averageRating - a.averageRating)
        .slice(0, 10);

      return stats;

    } catch (error) {
      console.error('Error getting feedback stats:', error);
      throw new Error(`Failed to get feedback stats: ${error.message}`);
    }
  }

  /**
   * Subscribe to real-time feedback updates for a report
   */
  static subscribeToReportFeedbacks(
    reportId: string, 
    callback: (feedbacks: ReportFeedback[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, this.COLLECTION_NAME),
      where('reportId', '==', reportId),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(q, (snapshot) => {
      const feedbacks = snapshot.docs.map(doc => this.convertFirestoreDoc(doc));
      callback(feedbacks);
    }, (error) => {
      console.error('Error in feedback subscription:', error);
    });
  }

  /**
   * Mark feedback as helpful (for other users to vote)
   */
  static async markFeedbackHelpful(feedbackId: string): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated');
      }

      const feedbackRef = doc(db, this.COLLECTION_NAME, feedbackId);
      const feedbackDoc = await getDoc(feedbackRef);

      if (!feedbackDoc.exists()) {
        throw new Error('Feedback not found');
      }

      const feedback = this.convertFirestoreDoc(feedbackDoc);
      const newHelpfulCount = (feedback.helpfulCount || 0) + 1;

      await updateDoc(feedbackRef, {
        helpfulCount: newHelpfulCount,
        updatedAt: Timestamp.fromDate(new Date())
      });

    } catch (error) {
      console.error('Error marking feedback as helpful:', error);
      throw new Error(`Failed to mark feedback as helpful: ${error.message}`);
    }
  }

  /**
   * Get department from category mapping
   */
  private static getDepartmentFromCategory(category: string): string {
    const departmentMapping: { [key: string]: string } = {
      'pothole': 'Public Works Department',
      'streetlight': 'Electrical Department',
      'water': 'Water Supply Department',
      'drainage': 'Public Works Department',
      'waste': 'Sanitation Department',
      'electricity': 'Electrical Department',
      'construction': 'Urban Development',
      'graffiti': 'Municipal Corporation',
      'traffic': 'Traffic Police',
      'other': 'General Administration'
    };

    return departmentMapping[category.toLowerCase()] || 'General Administration';
  }

  /**
   * Convert Firestore document to ReportFeedback object
   */
  private static convertFirestoreDoc(doc: QueryDocumentSnapshot | DocumentSnapshot): ReportFeedback {
    const data = doc.data()!;
    return {
      id: doc.id,
      reportId: data.reportId,
      userId: data.userId,
      userEmail: data.userEmail,
      rating: data.rating,
      comment: data.comment,
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
      isAnonymous: data.isAnonymous || false,
      helpfulCount: data.helpfulCount || 0,
      reportCategory: data.reportCategory,
      reportTitle: data.reportTitle,
      department: data.department
    };
  }
}
