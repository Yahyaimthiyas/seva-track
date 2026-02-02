import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface NotificationData {
  reportId: string;
  status: string;
  title: string;
  body: string;
  type?: 'status_update' | 'feedback_request' | 'general';
  actionRequired?: boolean;
  reportTitle?: string;
}

/**
 * Fallback notification service for Expo Go compatibility
 * Note: Push notifications require development build (not Expo Go) in SDK 53+
 */
export class NotificationService {
  private static readonly STORAGE_KEY = '@sevatrack_notifications';
  private static isInitialized = false;
  private static notifications: NotificationData[] = [];

  /**
   * Initialize notification service (Expo Go compatible)
   */
  static async initialize(): Promise<string | null> {
    try {
      this.isInitialized = true;
      
      // Load stored notifications
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.notifications = JSON.parse(stored);
      }

      console.log('📱 Notification service initialized (Expo Go mode)');
      return 'expo-go-fallback-token';
    } catch (error) {
      console.error('Error initializing notifications:', error);
      return null;
    }
  }

  /**
   * Get stored push token (fallback)
   */
  static async getPushToken(): Promise<string | null> {
    return 'expo-go-fallback-token';
  }

  /**
   * Send local notification (fallback to Alert)
   */
  static async sendLocalNotification(data: NotificationData): Promise<void> {
    try {
      // Store notification
      this.notifications.push({
        ...data,
        timestamp: Date.now()
      } as any);
      
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.notifications));
      
      // Show as alert in Expo Go
      Alert.alert(
        data.title,
        data.body,
        [
          {
            text: 'OK',
            onPress: () => console.log('Notification acknowledged')
          }
        ]
      );
    } catch (error) {
      console.error('Error sending local notification:', error);
    }
  }

  /**
   * Schedule report status notification
   */
  static async scheduleReportStatusNotification(
    reportId: string,
    status: string,
    delayMinutes: number = 0
  ): Promise<void> {
    try {
      const title = 'Report Status Update';
      const body = `Your report #${reportId} status: ${status}`;

      if (delayMinutes > 0) {
        // For Expo Go, just show immediate notification
        setTimeout(() => {
          this.sendLocalNotification({
            reportId,
            status,
            title,
            body,
            type: 'status_update'
          });
        }, delayMinutes * 60 * 1000);
      } else {
        await this.sendLocalNotification({
          reportId,
          status,
          title,
          body,
          type: 'status_update'
        });
      }
    } catch (error) {
      console.error('Error scheduling notification:', error);
    }
  }

  /**
   * Send feedback request notification when report is resolved
   */
  static async sendFeedbackRequestNotification(
    reportId: string,
    reportTitle: string,
    delayMinutes: number = 5
  ): Promise<void> {
    try {
      const title = '🌟 Share Your Feedback';
      const body = `Your report "${reportTitle}" has been resolved! How was our service?`;

      const notificationData: NotificationData = {
        reportId,
        status: 'resolved',
        title,
        body,
        type: 'feedback_request',
        actionRequired: true,
        reportTitle
      };

      if (delayMinutes > 0) {
        // Delay feedback request to give user time to see the resolution
        setTimeout(() => {
          this.sendLocalNotification(notificationData);
        }, delayMinutes * 60 * 1000);
      } else {
        await this.sendLocalNotification(notificationData);
      }
    } catch (error) {
      console.error('Error sending feedback request notification:', error);
    }
  }

  /**
   * Send feedback reminder notification
   */
  static async sendFeedbackReminderNotification(
    reportId: string,
    reportTitle: string,
    reminderCount: number = 1
  ): Promise<void> {
    try {
      const title = '📝 Feedback Reminder';
      const body = reminderCount === 1 
        ? `Don't forget to rate your experience with "${reportTitle}"`
        : `Last chance to share feedback on "${reportTitle}" - Help us improve!`;

      await this.sendLocalNotification({
        reportId,
        status: 'resolved',
        title,
        body,
        type: 'feedback_request',
        actionRequired: true,
        reportTitle
      });
    } catch (error) {
      console.error('Error sending feedback reminder:', error);
    }
  }

  /**
   * Schedule feedback reminders for resolved reports without feedback
   */
  static async scheduleFeedbackReminders(
    reportId: string,
    reportTitle: string
  ): Promise<void> {
    try {
      // First reminder after 24 hours
      setTimeout(() => {
        this.sendFeedbackReminderNotification(reportId, reportTitle, 1);
      }, 24 * 60 * 60 * 1000);

      // Second reminder after 72 hours (3 days)
      setTimeout(() => {
        this.sendFeedbackReminderNotification(reportId, reportTitle, 2);
      }, 72 * 60 * 60 * 1000);
    } catch (error) {
      console.error('Error scheduling feedback reminders:', error);
    }
  }

  /**
   * Get stored notifications
   */
  static async getStoredNotifications(): Promise<NotificationData[]> {
    try {
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error getting stored notifications:', error);
      return [];
    }
  }

  /**
   * Clear all notifications
   */
  static async clearAllNotifications(): Promise<void> {
    try {
      this.notifications = [];
      await AsyncStorage.removeItem(this.STORAGE_KEY);
    } catch (error) {
      console.error('Error clearing notifications:', error);
    }
  }

  /**
   * Get notification permissions status (fallback)
   */
  static async getPermissionStatus(): Promise<string> {
    return 'granted'; // Always granted in fallback mode
  }

  /**
   * Show development build reminder
   */
  static showDevelopmentBuildReminder(): void {
    Alert.alert(
      'Push Notifications',
      'For full push notification support, use a development build instead of Expo Go.\n\nLearn more: https://docs.expo.dev/push-notifications/overview/',
      [
        { text: 'OK', style: 'default' },
        { 
          text: 'Learn More', 
          onPress: () => console.log('Open development build docs')
        }
      ]
    );
  }

  /**
   * Get auth token (implement based on your auth system)
   */
  private static async getAuthToken(): Promise<string> {
    // Implement your authentication token retrieval
    return 'your-auth-token';
  }
}
