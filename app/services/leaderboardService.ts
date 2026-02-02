import { 
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit,
  doc,
  getDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

export interface UserContribution {
  userId: string;
  userEmail?: string;
  displayName?: string;
  photoURL?: string;
  reportCount: number;
  resolvedCount: number;
  rank: number;
  badge?: 'gold' | 'silver' | 'bronze';
  lastReportDate?: Date;
  joinDate?: Date;
  totalScore: number; // Weighted score based on different factors
}

export interface LeaderboardStats {
  totalUsers: number;
  totalReports: number;
  topContributor: UserContribution | null;
  averageReportsPerUser: number;
}

/**
 * Service for managing leaderboard functionality
 * Tracks user contributions and rankings based on report submissions
 */
export class LeaderboardService {
  private static readonly REPORTS_COLLECTION = 'reports';
  private static readonly USERS_COLLECTION = 'users';

  /**
   * Get leaderboard data with user contributions
   */
  static async getLeaderboard(limitCount: number = 10): Promise<{
    contributors: UserContribution[];
    stats: LeaderboardStats;
  }> {
    try {
      // Get all reports to calculate user contributions
      const reportsQuery = query(collection(db, this.REPORTS_COLLECTION));
      const reportsSnapshot = await getDocs(reportsQuery);
      
      // Map to store user contributions
      const userContributions = new Map<string, {
        reportCount: number;
        resolvedCount: number;
        lastReportDate?: Date;
        userEmail?: string;
      }>();

      // Process all reports to calculate contributions
      reportsSnapshot.docs.forEach(doc => {
        const report = doc.data();
        const userId = report.userId;
        const status = report.status;
        const createdAt = report.createdAt?.toDate() || new Date();
        const userEmail = report.userEmail;

        if (!userContributions.has(userId)) {
          userContributions.set(userId, {
            reportCount: 0,
            resolvedCount: 0,
            userEmail
          });
        }

        const contribution = userContributions.get(userId)!;
        contribution.reportCount++;
        
        if (status === 'resolved') {
          contribution.resolvedCount++;
        }

        // Update last report date
        if (!contribution.lastReportDate || createdAt > contribution.lastReportDate) {
          contribution.lastReportDate = createdAt;
        }
      });

      // Convert to UserContribution array and calculate scores
      const contributors: UserContribution[] = [];
      
      for (const [userId, contribution] of userContributions.entries()) {
        // Calculate weighted score (reports * 1 + resolved reports * 2)
        const totalScore = contribution.reportCount + (contribution.resolvedCount * 2);
        
        contributors.push({
          userId,
          userEmail: contribution.userEmail,
          displayName: contribution.userEmail?.split('@')[0] || `User ${userId.slice(0, 8)}`,
          reportCount: contribution.reportCount,
          resolvedCount: contribution.resolvedCount,
          rank: 0, // Will be set after sorting
          totalScore,
          lastReportDate: contribution.lastReportDate
        });
      }

      // Sort by total score (descending) and then by report count
      contributors.sort((a, b) => {
        if (b.totalScore !== a.totalScore) {
          return b.totalScore - a.totalScore;
        }
        return b.reportCount - a.reportCount;
      });

      // Assign ranks and badges
      contributors.forEach((contributor, index) => {
        contributor.rank = index + 1;
        
        // Assign badges to top 3
        if (index === 0) {
          contributor.badge = 'gold';
        } else if (index === 1) {
          contributor.badge = 'silver';
        } else if (index === 2) {
          contributor.badge = 'bronze';
        }
      });

      // Calculate stats
      const totalUsers = contributors.length;
      const totalReports = reportsSnapshot.docs.length;
      const topContributor = contributors.length > 0 ? contributors[0] : null;
      const averageReportsPerUser = totalUsers > 0 ? totalReports / totalUsers : 0;

      const stats: LeaderboardStats = {
        totalUsers,
        totalReports,
        topContributor,
        averageReportsPerUser: Math.round(averageReportsPerUser * 100) / 100
      };

      // Return limited results if specified
      const limitedContributors = limitCount > 0 ? contributors.slice(0, limitCount) : contributors;

      return {
        contributors: limitedContributors,
        stats
      };

    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      throw new Error(`Failed to fetch leaderboard: ${error.message}`);
    }
  }

  /**
   * Get current user's ranking and stats
   */
  static async getCurrentUserRanking(): Promise<UserContribution | null> {
    try {
      const user = auth.currentUser;
      if (!user) return null;

      const { contributors } = await this.getLeaderboard(0); // Get all contributors
      return contributors.find(c => c.userId === user.uid) || null;

    } catch (error) {
      console.error('Error getting current user ranking:', error);
      return null;
    }
  }

  /**
   * Get user's contribution history
   */
  static async getUserContributionHistory(userId: string): Promise<{
    totalReports: number;
    resolvedReports: number;
    pendingReports: number;
    recentReports: any[];
  }> {
    try {
      const reportsQuery = query(
        collection(db, this.REPORTS_COLLECTION),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(10)
      );

      const snapshot = await getDocs(reportsQuery);
      const reports = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate()
      }));

      const totalReports = reports.length;
      const resolvedReports = reports.filter(r => r.status === 'resolved').length;
      const pendingReports = reports.filter(r => r.status === 'pending').length;

      return {
        totalReports,
        resolvedReports,
        pendingReports,
        recentReports: reports.slice(0, 5) // Last 5 reports
      };

    } catch (error) {
      console.error('Error getting user contribution history:', error);
      throw new Error(`Failed to get user history: ${error.message}`);
    }
  }

  /**
   * Subscribe to real-time leaderboard updates
   */
  static subscribeToLeaderboard(
    callback: (data: { contributors: UserContribution[]; stats: LeaderboardStats }) => void,
    limitCount: number = 10
  ): Unsubscribe {
    const reportsQuery = query(collection(db, this.REPORTS_COLLECTION));
    
    return onSnapshot(reportsQuery, async () => {
      try {
        const data = await this.getLeaderboard(limitCount);
        callback(data);
      } catch (error) {
        console.error('Error in leaderboard subscription:', error);
      }
    });
  }

  /**
   * Get badge information
   */
  static getBadgeInfo(badge?: 'gold' | 'silver' | 'bronze') {
    const badges = {
      gold: {
        name: 'Gold Champion',
        icon: 'trophy',
        color: '#FFD700',
        description: 'Top contributor'
      },
      silver: {
        name: 'Silver Star',
        icon: 'medal',
        color: '#C0C0C0',
        description: '2nd place contributor'
      },
      bronze: {
        name: 'Bronze Hero',
        icon: 'medal-outline',
        color: '#CD7F32',
        description: '3rd place contributor'
      }
    };

    return badge ? badges[badge] : null;
  }

  /**
   * Get leaderboard position change (for future implementation with historical data)
   */
  static async getPositionChange(userId: string): Promise<{
    currentRank: number;
    previousRank?: number;
    change: 'up' | 'down' | 'same' | 'new';
  }> {
    try {
      const currentRanking = await this.getCurrentUserRanking();
      
      if (!currentRanking) {
        return {
          currentRank: 0,
          change: 'new'
        };
      }

      // For now, return current rank without historical comparison
      // This can be enhanced later with historical data storage
      return {
        currentRank: currentRanking.rank,
        change: 'same'
      };

    } catch (error) {
      console.error('Error getting position change:', error);
      return {
        currentRank: 0,
        change: 'new'
      };
    }
  }
}
