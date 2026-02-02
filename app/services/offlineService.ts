import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from "@react-native-community/netinfo";
import { Alert } from 'react-native';

interface QueuedReport {
  id: string;
  data: any;
  imageUri?: string;
  timestamp: number;
  retryCount: number;
}

interface OfflineQueue {
  reports: QueuedReport[];
  images: { [key: string]: string }; // reportId -> base64
}

/**
 * Offline-first service for report submission
 * Queues reports when offline and syncs when online
 */
export class OfflineService {
  private static readonly QUEUE_KEY = '@sevatrack_offline_queue';
  private static readonly MAX_RETRIES = 3;
  private static isProcessing = false;

  /**
   * Add report to offline queue
   */
  static async queueReport(reportData: any, imageUri?: string): Promise<string> {
    try {
      const reportId = `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Convert image to base64 for offline storage
      let imageBase64: string | undefined;
      if (imageUri) {
        const { FileSystem } = await import('expo-file-system');
        imageBase64 = await FileSystem.readAsStringAsync(imageUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      const queuedReport: QueuedReport = {
        id: reportId,
        data: { ...reportData, id: reportId },
        imageUri,
        timestamp: Date.now(),
        retryCount: 0,
      };

      // Get current queue
      const queue = await this.getQueue();
      queue.reports.push(queuedReport);
      
      if (imageBase64) {
        queue.images[reportId] = imageBase64;
      }

      // Save updated queue
      await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify(queue));
      
      Alert.alert(
        'Report Queued',
        'Your report has been saved and will be submitted when you\'re back online.',
        [{ text: 'OK' }]
      );

      return reportId;
    } catch (error) {
      console.error('Error queuing report:', error);
      throw new Error('Failed to save report offline');
    }
  }

  /**
   * Process offline queue when online
   */
  static async processQueue(): Promise<void> {
    if (this.isProcessing) return;
    
    try {
      this.isProcessing = true;
      const netState = await NetInfo.fetch();
      
      if (!netState.isConnected) {
        return;
      }

      const queue = await this.getQueue();
      if (queue.reports.length === 0) {
        return;
      }

      console.log(`Processing ${queue.reports.length} queued reports...`);
      
      const successfulReports: string[] = [];
      const failedReports: QueuedReport[] = [];

      for (const queuedReport of queue.reports) {
        try {
          await this.submitQueuedReport(queuedReport, queue.images[queuedReport.id]);
          successfulReports.push(queuedReport.id);
        } catch (error) {
          console.error(`Failed to submit report ${queuedReport.id}:`, error);
          
          queuedReport.retryCount++;
          if (queuedReport.retryCount < this.MAX_RETRIES) {
            failedReports.push(queuedReport);
          } else {
            console.log(`Report ${queuedReport.id} exceeded max retries, removing from queue`);
          }
        }
      }

      // Update queue with failed reports only
      const updatedQueue: OfflineQueue = {
        reports: failedReports,
        images: {},
      };

      // Keep images for failed reports
      failedReports.forEach(report => {
        if (queue.images[report.id]) {
          updatedQueue.images[report.id] = queue.images[report.id];
        }
      });

      await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify(updatedQueue));

      if (successfulReports.length > 0) {
        Alert.alert(
          'Reports Synced',
          `${successfulReports.length} queued report(s) have been successfully submitted.`,
          [{ text: 'OK' }]
        );
      }

    } catch (error) {
      console.error('Error processing queue:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Submit a queued report
   */
  private static async submitQueuedReport(queuedReport: QueuedReport, imageBase64?: string): Promise<void> {
    const { db } = await import('../config/firebase');
    const { collection, addDoc } = await import('firebase/firestore');
    const { storage } = await import('../config/firebase');
    const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');

    // Upload image if exists
    let imageUrl: string | undefined;
    if (imageBase64) {
      // Convert base64 back to file URI
      const { FileSystem } = await import('expo-file-system');
      const tempUri = `${FileSystem.cacheDirectory}temp_${queuedReport.id}.jpg`;
      
      await FileSystem.writeAsStringAsync(tempUri, imageBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Upload to Firebase Storage
      const imageRef = ref(storage, `reports/${queuedReport.id}/${Date.now()}.jpg`);
      const response = await fetch(tempUri);
      const blob = await response.blob();
      await uploadBytes(imageRef, blob);
      imageUrl = await getDownloadURL(imageRef);
      
      // Clean up temp file
      await FileSystem.deleteAsync(tempUri, { idempotent: true });
    }

    // Submit to Firestore
    const reportData = {
      ...queuedReport.data,
      image: imageUrl || queuedReport.data.image,
      syncedAt: new Date(),
    };

    await addDoc(collection(db, 'reports'), reportData);
  }

  /**
   * Get current offline queue
   */
  private static async getQueue(): Promise<OfflineQueue> {
    try {
      const queueData = await AsyncStorage.getItem(this.QUEUE_KEY);
      return queueData ? JSON.parse(queueData) : { reports: [], images: {} };
    } catch (error) {
      console.error('Error getting queue:', error);
      return { reports: [], images: {} };
    }
  }

  /**
   * Get queued reports count
   */
  static async getQueuedReportsCount(): Promise<number> {
    const queue = await this.getQueue();
    return queue.reports.length;
  }

  /**
   * Clear offline queue (for testing/debugging)
   */
  static async clearQueue(): Promise<void> {
    await AsyncStorage.removeItem(this.QUEUE_KEY);
  }

  /**
   * Initialize offline service - call this on app start
   */
  static async initialize(): Promise<void> {
    // Set up network listener
    NetInfo.addEventListener(state => {
      if (state.isConnected && !this.isProcessing) {
        // Delay processing to ensure stable connection
        setTimeout(() => {
          this.processQueue();
        }, 2000);
      }
    });

    // Process queue on initialization if online
    const netState = await NetInfo.fetch();
    if (netState.isConnected) {
      setTimeout(() => {
        this.processQueue();
      }, 1000);
    }
  }
}
