import { db } from '../config/firebase';
import { collection, addDoc, updateDoc, doc, getDoc, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface StatusUpdate {
  id: string;
  reportId: string;
  status: ReportStatus;
  previousStatus: ReportStatus;
  updatedBy: string;
  updatedAt: Date;
  notes?: string;
  attachments?: string[];
  estimatedCompletion?: Date;
  actualCompletion?: Date;
  departmentAssigned?: string;
  workerId?: string;
  location?: { latitude: number; longitude: number };
  photosBeforeAfter?: { before: string[]; after: string[] };
}

export type ReportStatus = 
  | 'submitted' 
  | 'acknowledged' 
  | 'assigned' 
  | 'in_progress' 
  | 'on_hold' 
  | 'requires_approval' 
  | 'completed' 
  | 'verified' 
  | 'closed' 
  | 'rejected';

export interface SLAConfiguration {
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  acknowledgmentTime: number; // hours
  assignmentTime: number; // hours
  resolutionTime: number; // hours
  escalationLevels: EscalationLevel[];
}

export interface EscalationLevel {
  level: number;
  triggerAfter: number; // hours
  notifyRoles: string[];
  actions: string[];
  autoAssign?: string; // department or role
}

export interface SLAStatus {
  reportId: string;
  category: string;
  severity: string;
  createdAt: Date;
  currentStatus: ReportStatus;
  slaConfig: SLAConfiguration;
  acknowledgmentDue: Date;
  assignmentDue: Date;
  resolutionDue: Date;
  isOverdue: boolean;
  escalationLevel: number;
  nextEscalation?: Date;
  breaches: SLABreach[];
}

export interface SLABreach {
  type: 'acknowledgment' | 'assignment' | 'resolution';
  expectedTime: Date;
  actualTime?: Date;
  delayHours: number;
  escalated: boolean;
  escalationActions: string[];
}

export interface ReportMetrics {
  totalReports: number;
  averageResolutionTime: number;
  slaCompliance: number;
  statusDistribution: { [key in ReportStatus]?: number };
  departmentPerformance: { [department: string]: DepartmentMetrics };
  trendData: TrendPoint[];
}

export interface DepartmentMetrics {
  assignedReports: number;
  completedReports: number;
  averageResolutionTime: number;
  slaCompliance: number;
  overdue: number;
}

export interface TrendPoint {
  date: Date;
  submitted: number;
  resolved: number;
  overdue: number;
}

/**
 * Advanced Status Tracking and SLA Management Service
 * Provides real-time status updates, automated escalations, and performance analytics
 */
export class StatusTrackingService {
  private static readonly SLA_CONFIGS: SLAConfiguration[] = [
    {
      category: 'water',
      severity: 'critical',
      acknowledgmentTime: 1,
      assignmentTime: 2,
      resolutionTime: 8,
      escalationLevels: [
        {
          level: 1,
          triggerAfter: 2,
          notifyRoles: ['supervisor', 'department_head'],
          actions: ['Send urgent notification', 'Assign backup team']
        },
        {
          level: 2,
          triggerAfter: 6,
          notifyRoles: ['municipal_commissioner', 'emergency_services'],
          actions: ['Executive escalation', 'Emergency protocol activation'],
          autoAssign: 'emergency_services'
        }
      ]
    },
    {
      category: 'pothole',
      severity: 'high',
      acknowledgmentTime: 4,
      assignmentTime: 8,
      resolutionTime: 48,
      escalationLevels: [
        {
          level: 1,
          triggerAfter: 24,
          notifyRoles: ['roads_supervisor'],
          actions: ['Priority assignment', 'Resource allocation review']
        },
        {
          level: 2,
          triggerAfter: 48,
          notifyRoles: ['infrastructure_head'],
          actions: ['Management review', 'Alternative solution assessment']
        }
      ]
    },
    {
      category: 'streetlight',
      severity: 'medium',
      acknowledgmentTime: 8,
      assignmentTime: 24,
      resolutionTime: 72,
      escalationLevels: [
        {
          level: 1,
          triggerAfter: 48,
          notifyRoles: ['electrical_supervisor'],
          actions: ['Schedule priority repair']
        }
      ]
    }
  ];

  /**
   * Update report status with comprehensive tracking
   */
  static async updateReportStatus(
    reportId: string,
    newStatus: ReportStatus,
    updateData: {
      updatedBy: string;
      notes?: string;
      attachments?: string[];
      estimatedCompletion?: Date;
      departmentAssigned?: string;
      workerId?: string;
      location?: { latitude: number; longitude: number };
      photosBeforeAfter?: { before: string[]; after: string[] };
    }
  ): Promise<StatusUpdate> {
    try {
      // Get current report data
      const reportDoc = await getDoc(doc(db, 'reports', reportId));
      if (!reportDoc.exists()) {
        throw new Error('Report not found');
      }

      const reportData = reportDoc.data();
      const previousStatus = reportData.status as ReportStatus;

      // Create status update record
      const statusUpdate: Omit<StatusUpdate, 'id'> = {
        reportId,
        status: newStatus,
        previousStatus,
        updatedAt: new Date(),
        ...updateData
      };

      // Add to status updates collection
      const statusUpdateDoc = await addDoc(collection(db, 'status_updates'), statusUpdate);
      const statusUpdateWithId = { ...statusUpdate, id: statusUpdateDoc.id };

      // Update the main report document
      await updateDoc(doc(db, 'reports', reportId), {
        status: newStatus,
        updatedAt: new Date(),
        ...(updateData.departmentAssigned && { assignedTo: updateData.departmentAssigned }),
        ...(updateData.workerId && { workerId: updateData.workerId }),
        ...(updateData.estimatedCompletion && { estimatedCompletion: updateData.estimatedCompletion }),
        ...(newStatus === 'completed' && { resolvedAt: new Date() })
      });

      // Update SLA tracking
      await this.updateSLATracking(reportId, newStatus);

      // Send notifications
      await this.sendStatusNotifications(reportId, newStatus, updateData.updatedBy);

      // Cache update locally
      await this.cacheStatusUpdate(statusUpdateWithId);

      return statusUpdateWithId;

    } catch (error) {
      console.error('Status update error:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive status history for a report
   */
  static async getStatusHistory(reportId: string): Promise<StatusUpdate[]> {
    try {
      const historyQuery = query(
        collection(db, 'status_updates'),
        where('reportId', '==', reportId),
        orderBy('updatedAt', 'desc')
      );

      const snapshot = await getDocs(historyQuery);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StatusUpdate));

    } catch (error) {
      console.error('Status history error:', error);
      return [];
    }
  }

  /**
   * Real-time status tracking with live updates
   */
  static subscribeToStatusUpdates(
    reportId: string,
    callback: (updates: StatusUpdate[]) => void
  ): () => void {
    const historyQuery = query(
      collection(db, 'status_updates'),
      where('reportId', '==', reportId),
      orderBy('updatedAt', 'desc')
    );

    return onSnapshot(historyQuery, (snapshot) => {
      const updates = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StatusUpdate));
      callback(updates);
    });
  }

  /**
   * SLA monitoring and automated escalation
   */
  static async initializeSLATracking(reportId: string, reportData: any): Promise<SLAStatus> {
    try {
      const slaConfig = this.getSLAConfiguration(reportData.category, reportData.severity);
      const createdAt = reportData.createdAt.toDate();

      const slaStatus: SLAStatus = {
        reportId,
        category: reportData.category,
        severity: reportData.severity,
        createdAt,
        currentStatus: reportData.status,
        slaConfig,
        acknowledgmentDue: new Date(createdAt.getTime() + slaConfig.acknowledgmentTime * 60 * 60 * 1000),
        assignmentDue: new Date(createdAt.getTime() + slaConfig.assignmentTime * 60 * 60 * 1000),
        resolutionDue: new Date(createdAt.getTime() + slaConfig.resolutionTime * 60 * 60 * 1000),
        isOverdue: false,
        escalationLevel: 0,
        breaches: []
      };

      // Store SLA tracking record
      await addDoc(collection(db, 'sla_tracking'), slaStatus);

      // Schedule SLA monitoring
      this.scheduleSLAMonitoring(slaStatus);

      return slaStatus;

    } catch (error) {
      console.error('SLA initialization error:', error);
      throw error;
    }
  }

  /**
   * Update SLA tracking when status changes
   */
  private static async updateSLATracking(reportId: string, newStatus: ReportStatus): Promise<void> {
    try {
      const slaQuery = query(
        collection(db, 'sla_tracking'),
        where('reportId', '==', reportId)
      );

      const snapshot = await getDocs(slaQuery);
      if (snapshot.empty) return;

      const slaDoc = snapshot.docs[0];
      const slaData = slaDoc.data() as SLAStatus;
      const now = new Date();

      // Check for SLA breaches
      const breaches = [...slaData.breaches];

      if (newStatus === 'acknowledged' && now > slaData.acknowledgmentDue) {
        breaches.push({
          type: 'acknowledgment',
          expectedTime: slaData.acknowledgmentDue,
          actualTime: now,
          delayHours: (now.getTime() - slaData.acknowledgmentDue.getTime()) / (1000 * 60 * 60),
          escalated: false,
          escalationActions: []
        });
      }

      if (newStatus === 'assigned' && now > slaData.assignmentDue) {
        breaches.push({
          type: 'assignment',
          expectedTime: slaData.assignmentDue,
          actualTime: now,
          delayHours: (now.getTime() - slaData.assignmentDue.getTime()) / (1000 * 60 * 60),
          escalated: false,
          escalationActions: []
        });
      }

      if (['completed', 'verified', 'closed'].includes(newStatus) && now > slaData.resolutionDue) {
        breaches.push({
          type: 'resolution',
          expectedTime: slaData.resolutionDue,
          actualTime: now,
          delayHours: (now.getTime() - slaData.resolutionDue.getTime()) / (1000 * 60 * 60),
          escalated: false,
          escalationActions: []
        });
      }

      // Update SLA tracking
      await updateDoc(doc(db, 'sla_tracking', slaDoc.id), {
        currentStatus: newStatus,
        breaches,
        isOverdue: breaches.length > 0
      });

    } catch (error) {
      console.error('SLA tracking update error:', error);
    }
  }

  /**
   * Automated escalation based on SLA breaches
   */
  static async processEscalations(): Promise<void> {
    try {
      const now = new Date();
      
      // Query overdue reports
      const overdueQuery = query(
        collection(db, 'sla_tracking'),
        where('isOverdue', '==', false) // Not yet escalated
      );

      const snapshot = await getDocs(overdueQuery);

      for (const doc of snapshot.docs) {
        const slaData = doc.data() as SLAStatus;
        
        // Check if escalation is needed
        const hoursOverdue = (now.getTime() - slaData.resolutionDue.getTime()) / (1000 * 60 * 60);
        
        for (const escalationLevel of slaData.slaConfig.escalationLevels) {
          if (hoursOverdue >= escalationLevel.triggerAfter && slaData.escalationLevel < escalationLevel.level) {
            await this.executeEscalation(slaData.reportId, escalationLevel, doc.id);
            break;
          }
        }
      }

    } catch (error) {
      console.error('Escalation processing error:', error);
    }
  }

  /**
   * Execute escalation actions
   */
  private static async executeEscalation(
    reportId: string,
    escalationLevel: EscalationLevel,
    slaDocId: string
  ): Promise<void> {
    try {
      // Send notifications to specified roles
      await this.sendEscalationNotifications(reportId, escalationLevel);

      // Execute automated actions
      for (const action of escalationLevel.actions) {
        await this.executeEscalationAction(reportId, action);
      }

      // Auto-assign if specified
      if (escalationLevel.autoAssign) {
        await this.updateReportStatus(reportId, 'assigned', {
          updatedBy: 'system_escalation',
          departmentAssigned: escalationLevel.autoAssign,
          notes: `Auto-assigned due to SLA escalation (Level ${escalationLevel.level})`
        });
      }

      // Update SLA tracking
      await updateDoc(doc(db, 'sla_tracking', slaDocId), {
        escalationLevel: escalationLevel.level,
        nextEscalation: escalationLevel.level < 2 ? 
          new Date(Date.now() + 24 * 60 * 60 * 1000) : null // Next escalation in 24 hours
      });

    } catch (error) {
      console.error('Escalation execution error:', error);
    }
  }

  /**
   * Generate comprehensive analytics and metrics
   */
  static async generateReportMetrics(
    timeRange: { start: Date; end: Date },
    filters?: { category?: string; department?: string; severity?: string }
  ): Promise<ReportMetrics> {
    try {
      // Query reports within time range
      let reportsQuery = query(
        collection(db, 'reports'),
        where('createdAt', '>=', timeRange.start),
        where('createdAt', '<=', timeRange.end)
      );

      const reportsSnapshot = await getDocs(reportsQuery);
      const reports = reportsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Apply filters
      const filteredReports = reports.filter(report => {
        if (filters?.category && report.category !== filters.category) return false;
        if (filters?.department && report.assignedTo !== filters.department) return false;
        if (filters?.severity && report.severity !== filters.severity) return false;
        return true;
      });

      // Calculate metrics
      const totalReports = filteredReports.length;
      const completedReports = filteredReports.filter(r => ['completed', 'verified', 'closed'].includes(r.status));
      
      const averageResolutionTime = completedReports.length > 0 ?
        completedReports.reduce((sum, report) => {
          if (report.resolvedAt && report.createdAt) {
            return sum + (report.resolvedAt.toDate().getTime() - report.createdAt.toDate().getTime());
          }
          return sum;
        }, 0) / completedReports.length / (1000 * 60 * 60) : 0; // Convert to hours

      // SLA compliance calculation
      const slaQuery = query(
        collection(db, 'sla_tracking'),
        where('createdAt', '>=', timeRange.start),
        where('createdAt', '<=', timeRange.end)
      );
      const slaSnapshot = await getDocs(slaQuery);
      const slaRecords = slaSnapshot.docs.map(doc => doc.data());
      const slaCompliant = slaRecords.filter(sla => sla.breaches.length === 0).length;
      const slaCompliance = slaRecords.length > 0 ? slaCompliant / slaRecords.length : 1;

      // Status distribution
      const statusDistribution: { [key in ReportStatus]?: number } = {};
      filteredReports.forEach(report => {
        statusDistribution[report.status as ReportStatus] = 
          (statusDistribution[report.status as ReportStatus] || 0) + 1;
      });

      // Department performance
      const departmentPerformance: { [department: string]: DepartmentMetrics } = {};
      const departments = [...new Set(filteredReports.map(r => r.assignedTo).filter(Boolean))];
      
      for (const dept of departments) {
        const deptReports = filteredReports.filter(r => r.assignedTo === dept);
        const deptCompleted = deptReports.filter(r => ['completed', 'verified', 'closed'].includes(r.status));
        const deptOverdue = deptReports.filter(r => {
          // Check if report is overdue based on SLA
          return false; // Simplified for now
        });

        departmentPerformance[dept] = {
          assignedReports: deptReports.length,
          completedReports: deptCompleted.length,
          averageResolutionTime: 0, // Calculate similar to overall average
          slaCompliance: 1, // Calculate based on SLA records
          overdue: deptOverdue.length
        };
      }

      // Trend data (daily aggregation)
      const trendData: TrendPoint[] = [];
      const dayMs = 24 * 60 * 60 * 1000;
      for (let date = new Date(timeRange.start); date <= timeRange.end; date = new Date(date.getTime() + dayMs)) {
        const dayStart = new Date(date);
        const dayEnd = new Date(date.getTime() + dayMs);
        
        const dayReports = filteredReports.filter(r => {
          const createdAt = r.createdAt.toDate();
          return createdAt >= dayStart && createdAt < dayEnd;
        });

        const dayResolved = filteredReports.filter(r => {
          if (!r.resolvedAt) return false;
          const resolvedAt = r.resolvedAt.toDate();
          return resolvedAt >= dayStart && resolvedAt < dayEnd;
        });

        trendData.push({
          date: new Date(date),
          submitted: dayReports.length,
          resolved: dayResolved.length,
          overdue: 0 // Calculate based on SLA
        });
      }

      return {
        totalReports,
        averageResolutionTime,
        slaCompliance,
        statusDistribution,
        departmentPerformance,
        trendData
      };

    } catch (error) {
      console.error('Metrics generation error:', error);
      throw error;
    }
  }

  /**
   * Utility methods
   */
  private static getSLAConfiguration(category: string, severity: string): SLAConfiguration {
    return this.SLA_CONFIGS.find(config => 
      config.category === category && config.severity === severity
    ) || this.getDefaultSLAConfig();
  }

  private static getDefaultSLAConfig(): SLAConfiguration {
    return {
      category: 'general',
      severity: 'medium',
      acknowledgmentTime: 8,
      assignmentTime: 24,
      resolutionTime: 72,
      escalationLevels: [
        {
          level: 1,
          triggerAfter: 48,
          notifyRoles: ['supervisor'],
          actions: ['Send reminder notification']
        }
      ]
    };
  }

  private static scheduleSLAMonitoring(slaStatus: SLAStatus): void {
    // In production, use a proper job scheduler
    // This is a simplified implementation
    const checkInterval = 60 * 60 * 1000; // Check every hour
    
    const monitor = setInterval(async () => {
      try {
        const now = new Date();
        if (now > slaStatus.resolutionDue) {
          await this.processEscalations();
          clearInterval(monitor);
        }
      } catch (error) {
        console.error('SLA monitoring error:', error);
      }
    }, checkInterval);
  }

  private static async sendStatusNotifications(
    reportId: string,
    status: ReportStatus,
    updatedBy: string
  ): Promise<void> {
    // Implement notification logic (push notifications, SMS, email)
    console.log(`Status notification: Report ${reportId} updated to ${status} by ${updatedBy}`);
  }

  private static async sendEscalationNotifications(
    reportId: string,
    escalationLevel: EscalationLevel
  ): Promise<void> {
    // Implement escalation notification logic
    console.log(`Escalation notification: Report ${reportId} escalated to level ${escalationLevel.level}`);
  }

  private static async executeEscalationAction(reportId: string, action: string): Promise<void> {
    // Implement specific escalation actions
    console.log(`Executing escalation action: ${action} for report ${reportId}`);
  }

  private static async cacheStatusUpdate(statusUpdate: StatusUpdate): Promise<void> {
    try {
      const cacheKey = `status_update_${statusUpdate.reportId}`;
      const existingUpdates = await AsyncStorage.getItem(cacheKey);
      const updates = existingUpdates ? JSON.parse(existingUpdates) : [];
      updates.unshift(statusUpdate);
      
      // Keep only last 10 updates in cache
      const trimmedUpdates = updates.slice(0, 10);
      await AsyncStorage.setItem(cacheKey, JSON.stringify(trimmedUpdates));
    } catch (error) {
      console.warn('Status update caching failed:', error);
    }
  }
}
