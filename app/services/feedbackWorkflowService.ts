import { auth } from '../config/firebase';
import { FirebaseReportService, Report } from './firebaseReportService';
import { FeedbackService } from './feedbackService';
import { NotificationService } from './notificationService';

/**
 * Service to handle the complete feedback workflow when reports are resolved
 */
export class FeedbackWorkflowService {
  
  /**
   * Handle report resolution and trigger feedback workflow
   */
  static async handleReportResolution(
    reportId: string,
    reportData: Report,
    resolvedBy?: string
  ): Promise<void> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated');
      }

      // Update report status to resolved
      await FirebaseReportService.updateReport(reportId, {
        status: 'resolved',
        assignedTo: resolvedBy
      });

      // Send immediate notification about resolution
      await NotificationService.scheduleReportStatusNotification(
        reportId,
        'resolved',
        0 // Immediate
      );

      // Send feedback request notification after 5 minutes
      await NotificationService.sendFeedbackRequestNotification(
        reportId,
        reportData.title,
        5 // 5 minutes delay
      );

      // Schedule feedback reminders
      await NotificationService.scheduleFeedbackReminders(
        reportId,
        reportData.title
      );

      console.log('Feedback workflow initiated for report:', reportId);

    } catch (error) {
      console.error('Error handling report resolution:', error);
      throw error;
    }
  }

  /**
   * Check if user can provide feedback for a report
   */
  static async canProvideFeedback(
    reportId: string,
    userId?: string
  ): Promise<{
    canProvide: boolean;
    reason?: string;
    existingFeedback?: any;
  }> {
    try {
      const currentUserId = userId || auth.currentUser?.uid;
      if (!currentUserId) {
        return {
          canProvide: false,
          reason: 'User must be authenticated'
        };
      }

      // Get the report
      const report = await FirebaseReportService.getReport(reportId);
      if (!report) {
        return {
          canProvide: false,
          reason: 'Report not found'
        };
      }

      // Check if report is resolved
      if (report.status !== 'resolved') {
        return {
          canProvide: false,
          reason: 'Report must be resolved to provide feedback'
        };
      }

      // Check if user is the report owner
      if (report.userId !== currentUserId) {
        return {
          canProvide: false,
          reason: 'Only the report owner can provide feedback'
        };
      }

      // Check if user already provided feedback
      const existingFeedback = await FeedbackService.getUserFeedbackForReport(
        reportId,
        currentUserId
      );

      if (existingFeedback) {
        return {
          canProvide: false,
          reason: 'Feedback already provided',
          existingFeedback
        };
      }

      return {
        canProvide: true
      };

    } catch (error) {
      console.error('Error checking feedback eligibility:', error);
      return {
        canProvide: false,
        reason: 'Error checking eligibility'
      };
    }
  }

  /**
   * Get reports that need feedback from user
   */
  static async getReportsNeedingFeedback(userId?: string): Promise<Report[]> {
    try {
      const currentUserId = userId || auth.currentUser?.uid;
      if (!currentUserId) {
        return [];
      }

      // Get user's resolved reports
      const { reports } = await FirebaseReportService.getReports({
        userId: currentUserId,
        status: 'resolved',
        orderBy: 'updatedAt',
        orderDirection: 'desc'
      });

      // Filter reports that don't have feedback yet
      const reportsNeedingFeedback: Report[] = [];
      
      for (const report of reports) {
        const existingFeedback = await FeedbackService.getUserFeedbackForReport(
          report.id!,
          currentUserId
        );
        
        if (!existingFeedback) {
          reportsNeedingFeedback.push(report);
        }
      }

      return reportsNeedingFeedback;

    } catch (error) {
      console.error('Error getting reports needing feedback:', error);
      return [];
    }
  }

  /**
   * Get feedback statistics for a user's reports
   */
  static async getUserReportsFeedbackStats(userId?: string): Promise<{
    totalResolvedReports: number;
    reportsWithFeedback: number;
    averageRating: number;
    feedbackRate: number;
  }> {
    try {
      const currentUserId = userId || auth.currentUser?.uid;
      if (!currentUserId) {
        return {
          totalResolvedReports: 0,
          reportsWithFeedback: 0,
          averageRating: 0,
          feedbackRate: 0
        };
      }

      // Get user's resolved reports
      const { reports } = await FirebaseReportService.getReports({
        userId: currentUserId,
        status: 'resolved'
      });

      const totalResolvedReports = reports.length;
      let reportsWithFeedback = 0;
      let totalRating = 0;

      // Check feedback for each report
      for (const report of reports) {
        const feedbacks = await FeedbackService.getReportFeedbacks(report.id!);
        if (feedbacks.length > 0) {
          reportsWithFeedback++;
          // Calculate average rating for this report
          const reportAverage = feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length;
          totalRating += reportAverage;
        }
      }

      const averageRating = reportsWithFeedback > 0 ? totalRating / reportsWithFeedback : 0;
      const feedbackRate = totalResolvedReports > 0 ? (reportsWithFeedback / totalResolvedReports) * 100 : 0;

      return {
        totalResolvedReports,
        reportsWithFeedback,
        averageRating,
        feedbackRate
      };

    } catch (error) {
      console.error('Error getting user feedback stats:', error);
      return {
        totalResolvedReports: 0,
        reportsWithFeedback: 0,
        averageRating: 0,
        feedbackRate: 0
      };
    }
  }

  /**
   * Send feedback reminder to user
   */
  static async sendFeedbackReminder(
    reportId: string,
    userId?: string
  ): Promise<void> {
    try {
      const currentUserId = userId || auth.currentUser?.uid;
      if (!currentUserId) {
        throw new Error('User must be authenticated');
      }

      const report = await FirebaseReportService.getReport(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      // Check if user can provide feedback
      const { canProvide } = await this.canProvideFeedback(reportId, currentUserId);
      if (!canProvide) {
        return; // Don't send reminder if user can't provide feedback
      }

      // Send reminder notification
      await NotificationService.sendFeedbackReminderNotification(
        reportId,
        report.title
      );

    } catch (error) {
      console.error('Error sending feedback reminder:', error);
      throw error;
    }
  }

  /**
   * Process feedback submission and update related data
   */
  static async processFeedbackSubmission(
    reportId: string,
    feedbackData: {
      rating: number;
      comment: string;
      isAnonymous?: boolean;
    }
  ): Promise<string> {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User must be authenticated');
      }

      // Verify user can provide feedback
      const { canProvide, reason } = await this.canProvideFeedback(reportId, user.uid);
      if (!canProvide) {
        throw new Error(reason || 'Cannot provide feedback');
      }

      // Create feedback
      const feedbackId = await FeedbackService.createFeedback({
        reportId,
        rating: feedbackData.rating,
        comment: feedbackData.comment,
        isAnonymous: feedbackData.isAnonymous
      });

      // Update report metadata to indicate feedback received
      const report = await FirebaseReportService.getReport(reportId);
      if (report) {
        await FirebaseReportService.updateReport(reportId, {
          metadata: {
            ...report.metadata,
            feedbackReceived: true,
            feedbackId,
            feedbackRating: feedbackData.rating,
            feedbackReceivedAt: new Date().toISOString()
          }
        });
      }

      console.log('Feedback processed successfully:', feedbackId);
      return feedbackId;

    } catch (error) {
      console.error('Error processing feedback submission:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive feedback insights for administrators
   */
  static async getAdminFeedbackInsights(): Promise<{
    totalFeedbacks: number;
    averageRating: number;
    feedbackTrends: {
      period: string;
      count: number;
      averageRating: number;
    }[];
    departmentPerformance: {
      department: string;
      count: number;
      averageRating: number;
      trend: 'up' | 'down' | 'stable';
    }[];
    lowRatedReports: {
      reportId: string;
      title: string;
      rating: number;
      feedbackCount: number;
    }[];
  }> {
    try {
      const stats = await FeedbackService.getFeedbackStats();
      
      // Calculate trends (simplified - in real app, you'd compare with historical data)
      const feedbackTrends = [
        { period: 'This Week', count: Math.floor(stats.totalFeedbacks * 0.3), averageRating: stats.averageRating },
        { period: 'Last Week', count: Math.floor(stats.totalFeedbacks * 0.25), averageRating: stats.averageRating - 0.1 },
        { period: 'This Month', count: stats.totalFeedbacks, averageRating: stats.averageRating },
      ];

      // Department performance with trends
      const departmentPerformance = Object.entries(stats.byDepartment).map(([dept, data]) => ({
        department: dept,
        count: data.count,
        averageRating: data.averageRating,
        trend: data.averageRating > 3.5 ? 'up' : data.averageRating < 2.5 ? 'down' : 'stable' as 'up' | 'down' | 'stable'
      }));

      // Low rated reports (rating < 3.0)
      const lowRatedReports = stats.topRatedReports
        .filter(report => report.averageRating < 3.0)
        .map(report => ({
          reportId: report.reportId,
          title: report.reportTitle,
          rating: report.averageRating,
          feedbackCount: report.feedbackCount
        }))
        .slice(0, 10);

      return {
        totalFeedbacks: stats.totalFeedbacks,
        averageRating: stats.averageRating,
        feedbackTrends,
        departmentPerformance,
        lowRatedReports
      };

    } catch (error) {
      console.error('Error getting admin feedback insights:', error);
      return {
        totalFeedbacks: 0,
        averageRating: 0,
        feedbackTrends: [],
        departmentPerformance: [],
        lowRatedReports: []
      };
    }
  }
}
