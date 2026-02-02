import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '../config/firebase';
import { collection, addDoc, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';

export interface ProofOfWorkChallenge {
  id: string;
  userId: string;
  reportId?: string;
  challengeType: 'computational' | 'behavioral' | 'biometric' | 'location' | 'temporal';
  difficulty: number;
  challenge: string;
  solution?: string;
  startTime: Date;
  completionTime?: Date;
  isValid: boolean;
  score: number;
  metadata?: any;
}

export interface VerificationResult {
  isVerified: boolean;
  score: number;
  challenges: ProofOfWorkChallenge[];
  riskLevel: 'low' | 'medium' | 'high';
  trustScore: number;
  recommendations: string[];
}

export interface UserTrustProfile {
  userId: string;
  totalReports: number;
  verifiedReports: number;
  averageVerificationScore: number;
  trustLevel: 'new' | 'bronze' | 'silver' | 'gold' | 'platinum';
  riskFactors: string[];
  behaviorPattern: BehaviorPattern;
  lastActivity: Date;
}

export interface BehaviorPattern {
  reportingFrequency: number; // reports per day
  timePatterns: number[]; // hours of day when user is active
  locationConsistency: number; // 0-1 score
  deviceConsistency: number; // 0-1 score
  interactionPatterns: {
    averageFormCompletionTime: number;
    typingSpeed: number;
    mouseMovements: number[];
  };
}

/**
 * Proof-of-Work Verification Service
 * Implements multiple verification mechanisms to prevent spam and ensure report authenticity
 */
export class ProofOfWorkService {
  private static readonly VERIFICATION_THRESHOLD = 0.7;
  private static readonly MAX_DAILY_REPORTS = 10;
  private static readonly COMPUTATIONAL_DIFFICULTY = 4; // Number of leading zeros required

  /**
   * Generate comprehensive verification challenges
   */
  static async generateVerificationChallenges(
    userId: string,
    reportData: any,
    reportId?: string
  ): Promise<ProofOfWorkChallenge[]> {
    try {
      const userProfile = await this.getUserTrustProfile(userId);
      const challenges: ProofOfWorkChallenge[] = [];

      // Determine required challenges based on user trust level and risk factors
      const requiredChallenges = this.determineRequiredChallenges(userProfile, reportData);

      for (const challengeType of requiredChallenges) {
        const challenge = await this.generateChallenge(challengeType, userId, reportData, reportId);
        challenges.push(challenge);
      }

      return challenges;

    } catch (error) {
      console.error('Challenge generation error:', error);
      // Return minimal challenge if generation fails
      return [await this.generateChallenge('computational', userId, reportData, reportId)];
    }
  }

  /**
   * Verify completed challenges and calculate trust score
   */
  static async verifyProofOfWork(
    challenges: ProofOfWorkChallenge[],
    solutions: { [challengeId: string]: any }
  ): Promise<VerificationResult> {
    try {
      let totalScore = 0;
      let maxScore = 0;
      const verifiedChallenges: ProofOfWorkChallenge[] = [];

      for (const challenge of challenges) {
        const solution = solutions[challenge.id];
        const verificationResult = await this.verifyChallenge(challenge, solution);
        
        challenge.isValid = verificationResult.isValid;
        challenge.score = verificationResult.score;
        challenge.completionTime = new Date();
        
        totalScore += verificationResult.score;
        maxScore += challenge.difficulty;
        verifiedChallenges.push(challenge);

        // Store challenge result
        await addDoc(collection(db, 'proof_of_work'), challenge);
      }

      const overallScore = maxScore > 0 ? totalScore / maxScore : 0;
      const riskLevel = this.calculateRiskLevel(overallScore, challenges);
      const trustScore = await this.calculateTrustScore(challenges[0].userId, overallScore);

      const result: VerificationResult = {
        isVerified: overallScore >= this.VERIFICATION_THRESHOLD,
        score: overallScore,
        challenges: verifiedChallenges,
        riskLevel,
        trustScore,
        recommendations: this.generateRecommendations(overallScore, riskLevel, challenges)
      };

      // Update user trust profile
      await this.updateUserTrustProfile(challenges[0].userId, result);

      return result;

    } catch (error) {
      console.error('Proof of work verification error:', error);
      return {
        isVerified: false,
        score: 0,
        challenges: [],
        riskLevel: 'high',
        trustScore: 0,
        recommendations: ['Verification failed - please try again']
      };
    }
  }

  /**
   * Generate specific challenge based on type
   */
  private static async generateChallenge(
    type: ProofOfWorkChallenge['challengeType'],
    userId: string,
    reportData: any,
    reportId?: string
  ): Promise<ProofOfWorkChallenge> {
    const challengeId = `challenge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const baseChallenge = {
      id: challengeId,
      userId,
      reportId,
      challengeType: type,
      startTime: new Date(),
      isValid: false,
      score: 0
    };

    switch (type) {
      case 'computational':
        return {
          ...baseChallenge,
          difficulty: this.COMPUTATIONAL_DIFFICULTY,
          challenge: await this.generateComputationalChallenge(),
          metadata: { algorithm: 'sha256', targetPrefix: '0'.repeat(this.COMPUTATIONAL_DIFFICULTY) }
        };

      case 'behavioral':
        return {
          ...baseChallenge,
          difficulty: 3,
          challenge: await this.generateBehavioralChallenge(),
          metadata: { expectedPatterns: await this.getUserBehaviorBaseline(userId) }
        };

      case 'biometric':
        return {
          ...baseChallenge,
          difficulty: 4,
          challenge: 'biometric_verification',
          metadata: { requiredBiometrics: ['typing_pattern', 'device_motion'] }
        };

      case 'location':
        return {
          ...baseChallenge,
          difficulty: 2,
          challenge: await this.generateLocationChallenge(reportData.location),
          metadata: { reportLocation: reportData.location, tolerance: 100 }
        };

      case 'temporal':
        return {
          ...baseChallenge,
          difficulty: 1,
          challenge: 'temporal_verification',
          metadata: { 
            minCompletionTime: 30000, // 30 seconds
            maxCompletionTime: 300000, // 5 minutes
            expectedTimeRange: await this.getExpectedCompletionTime(userId)
          }
        };

      default:
        return {
          ...baseChallenge,
          difficulty: 1,
          challenge: 'default_verification'
        };
    }
  }

  /**
   * Computational proof-of-work challenge (similar to blockchain mining)
   */
  private static async generateComputationalChallenge(): Promise<string> {
    const nonce = Math.random().toString(36).substr(2, 16);
    const timestamp = Date.now().toString();
    const data = `${nonce}_${timestamp}`;
    
    return JSON.stringify({
      data,
      target: '0'.repeat(this.COMPUTATIONAL_DIFFICULTY),
      instruction: `Find a number that when appended to "${data}" and hashed with SHA-256 produces a hash starting with ${this.COMPUTATIONAL_DIFFICULTY} zeros`
    });
  }

  /**
   * Behavioral analysis challenge
   */
  private static async generateBehavioralChallenge(): Promise<string> {
    const challenges = [
      'Complete this form naturally - we will analyze your typing patterns',
      'Describe the issue in your own words (minimum 50 characters)',
      'Select the category that best matches your report from the options below',
      'Rate the severity of this issue from 1-10 and explain why'
    ];

    return JSON.stringify({
      type: 'behavioral_analysis',
      instruction: challenges[Math.floor(Math.random() * challenges.length)],
      trackMetrics: ['typing_speed', 'pause_patterns', 'correction_frequency', 'completion_time']
    });
  }

  /**
   * Location-based verification challenge
   */
  private static async generateLocationChallenge(reportLocation: { latitude: number; longitude: number }): Promise<string> {
    return JSON.stringify({
      type: 'location_verification',
      instruction: 'Verify your current location matches the report location',
      targetLocation: reportLocation,
      tolerance: 100, // meters
      requiresMovement: false
    });
  }

  /**
   * Verify individual challenge solution
   */
  private static async verifyChallenge(
    challenge: ProofOfWorkChallenge,
    solution: any
  ): Promise<{ isValid: boolean; score: number }> {
    try {
      switch (challenge.challengeType) {
        case 'computational':
          return await this.verifyComputationalSolution(challenge, solution);
        
        case 'behavioral':
          return await this.verifyBehavioralPattern(challenge, solution);
        
        case 'biometric':
          return await this.verifyBiometricData(challenge, solution);
        
        case 'location':
          return await this.verifyLocationProof(challenge, solution);
        
        case 'temporal':
          return await this.verifyTemporalPattern(challenge, solution);
        
        default:
          return { isValid: true, score: 0.5 };
      }
    } catch (error) {
      console.error(`Challenge verification error (${challenge.challengeType}):`, error);
      return { isValid: false, score: 0 };
    }
  }

  /**
   * Verify computational proof-of-work solution
   */
  private static async verifyComputationalSolution(
    challenge: ProofOfWorkChallenge,
    solution: { nonce: string }
  ): Promise<{ isValid: boolean; score: number }> {
    try {
      const challengeData = JSON.parse(challenge.challenge);
      const testString = `${challengeData.data}${solution.nonce}`;
      
      const hash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        testString,
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      const isValid = hash.startsWith(challengeData.target);
      const score = isValid ? 1 : 0;

      return { isValid, score };
    } catch (error) {
      return { isValid: false, score: 0 };
    }
  }

  /**
   * Verify behavioral patterns
   */
  private static async verifyBehavioralPattern(
    challenge: ProofOfWorkChallenge,
    solution: {
      typingSpeed: number;
      pausePatterns: number[];
      completionTime: number;
      textInput: string;
    }
  ): Promise<{ isValid: boolean; score: number }> {
    let score = 0;
    const maxScore = 4;

    // Check typing speed (reasonable human range: 20-100 WPM)
    if (solution.typingSpeed >= 20 && solution.typingSpeed <= 100) {
      score += 1;
    }

    // Check completion time (not too fast, not too slow)
    if (solution.completionTime >= 10000 && solution.completionTime <= 300000) {
      score += 1;
    }

    // Check text quality (minimum length, reasonable content)
    if (solution.textInput && solution.textInput.length >= 10) {
      score += 1;
    }

    // Check pause patterns (human-like hesitations)
    if (solution.pausePatterns && solution.pausePatterns.length > 0) {
      const avgPause = solution.pausePatterns.reduce((a, b) => a + b, 0) / solution.pausePatterns.length;
      if (avgPause >= 100 && avgPause <= 2000) { // 100ms to 2s average pause
        score += 1;
      }
    }

    return {
      isValid: score >= maxScore * 0.75,
      score: score / maxScore
    };
  }

  /**
   * Verify biometric data
   */
  private static async verifyBiometricData(
    challenge: ProofOfWorkChallenge,
    solution: {
      deviceMotion?: any;
      typingPattern?: any;
      touchPressure?: number[];
    }
  ): Promise<{ isValid: boolean; score: number }> {
    let score = 0;
    const maxScore = 3;

    // Verify device motion (human-like movement patterns)
    if (solution.deviceMotion) {
      const motionVariance = this.calculateMotionVariance(solution.deviceMotion);
      if (motionVariance > 0.01 && motionVariance < 1.0) { // Reasonable human movement
        score += 1;
      }
    }

    // Verify typing pattern consistency
    if (solution.typingPattern) {
      const patternConsistency = this.calculateTypingConsistency(solution.typingPattern);
      if (patternConsistency > 0.6) {
        score += 1;
      }
    }

    // Verify touch pressure variation
    if (solution.touchPressure && solution.touchPressure.length > 0) {
      const pressureVariance = this.calculateVariance(solution.touchPressure);
      if (pressureVariance > 0.1) { // Human touch has natural variation
        score += 1;
      }
    }

    return {
      isValid: score >= maxScore * 0.67,
      score: score / maxScore
    };
  }

  /**
   * Verify location proof
   */
  private static async verifyLocationProof(
    challenge: ProofOfWorkChallenge,
    solution: { currentLocation: { latitude: number; longitude: number } }
  ): Promise<{ isValid: boolean; score: number }> {
    try {
      const challengeData = JSON.parse(challenge.challenge);
      const targetLocation = challengeData.targetLocation;
      const tolerance = challengeData.tolerance || 100;

      const distance = this.calculateDistance(
        targetLocation.latitude,
        targetLocation.longitude,
        solution.currentLocation.latitude,
        solution.currentLocation.longitude
      );

      const isValid = distance <= tolerance;
      const score = isValid ? Math.max(0, 1 - (distance / tolerance)) : 0;

      return { isValid, score };
    } catch (error) {
      return { isValid: false, score: 0 };
    }
  }

  /**
   * Verify temporal patterns
   */
  private static async verifyTemporalPattern(
    challenge: ProofOfWorkChallenge,
    solution: { completionTime: number }
  ): Promise<{ isValid: boolean; score: number }> {
    const metadata = challenge.metadata;
    const minTime = metadata?.minCompletionTime || 30000;
    const maxTime = metadata?.maxCompletionTime || 300000;

    const isValid = solution.completionTime >= minTime && solution.completionTime <= maxTime;
    
    // Score based on how close to expected time range
    let score = 0;
    if (isValid) {
      const optimalTime = (minTime + maxTime) / 2;
      const deviation = Math.abs(solution.completionTime - optimalTime) / optimalTime;
      score = Math.max(0, 1 - deviation);
    }

    return { isValid, score };
  }

  /**
   * Determine required challenges based on user profile and risk assessment
   */
  private static determineRequiredChallenges(
    userProfile: UserTrustProfile,
    reportData: any
  ): ProofOfWorkChallenge['challengeType'][] {
    const challenges: ProofOfWorkChallenge['challengeType'][] = [];

    // Always require computational proof for spam prevention
    challenges.push('computational');

    // Behavioral analysis for new users or suspicious patterns
    if (userProfile.trustLevel === 'new' || userProfile.riskFactors.length > 0) {
      challenges.push('behavioral');
    }

    // Location verification for location-based reports
    if (reportData.location) {
      challenges.push('location');
    }

    // Temporal verification for all users
    challenges.push('temporal');

    // Biometric verification for high-risk users
    if (userProfile.riskFactors.includes('suspicious_activity') || 
        userProfile.trustLevel === 'new') {
      challenges.push('biometric');
    }

    return challenges;
  }

  /**
   * Utility methods
   */
  private static calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private static calculateVariance(values: number[]): number {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return variance;
  }

  private static calculateMotionVariance(motionData: any): number {
    // Simplified motion variance calculation
    if (!motionData || !motionData.accelerometer) return 0;
    const values = [motionData.accelerometer.x, motionData.accelerometer.y, motionData.accelerometer.z];
    return this.calculateVariance(values);
  }

  private static calculateTypingConsistency(typingPattern: any): number {
    // Simplified typing consistency calculation
    if (!typingPattern || !typingPattern.intervals) return 0;
    const variance = this.calculateVariance(typingPattern.intervals);
    return Math.max(0, 1 - variance / 1000); // Normalize variance
  }

  private static calculateRiskLevel(score: number, challenges: ProofOfWorkChallenge[]): 'low' | 'medium' | 'high' {
    if (score >= 0.8) return 'low';
    if (score >= 0.6) return 'medium';
    return 'high';
  }

  private static async calculateTrustScore(userId: string, currentScore: number): Promise<number> {
    try {
      const userProfile = await this.getUserTrustProfile(userId);
      const historicalScore = userProfile.averageVerificationScore;
      
      // Weighted average: 70% historical, 30% current
      return historicalScore * 0.7 + currentScore * 0.3;
    } catch (error) {
      return currentScore;
    }
  }

  private static generateRecommendations(
    score: number,
    riskLevel: string,
    challenges: ProofOfWorkChallenge[]
  ): string[] {
    const recommendations: string[] = [];

    if (score < 0.5) {
      recommendations.push('Verification score is low - please complete all challenges carefully');
    }

    if (riskLevel === 'high') {
      recommendations.push('High risk detected - additional verification may be required');
    }

    const failedChallenges = challenges.filter(c => !c.isValid);
    if (failedChallenges.length > 0) {
      recommendations.push(`Failed challenges: ${failedChallenges.map(c => c.challengeType).join(', ')}`);
    }

    if (recommendations.length === 0) {
      recommendations.push('Verification completed successfully');
    }

    return recommendations;
  }

  private static async getUserTrustProfile(userId: string): Promise<UserTrustProfile> {
    try {
      // Query user's historical data
      const userQuery = query(
        collection(db, 'user_trust_profiles'),
        where('userId', '==', userId),
        limit(1)
      );
      
      const snapshot = await getDocs(userQuery);
      
      if (!snapshot.empty) {
        return snapshot.docs[0].data() as UserTrustProfile;
      }

      // Return default profile for new users
      return {
        userId,
        totalReports: 0,
        verifiedReports: 0,
        averageVerificationScore: 0.5,
        trustLevel: 'new',
        riskFactors: [],
        behaviorPattern: {
          reportingFrequency: 0,
          timePatterns: [],
          locationConsistency: 0,
          deviceConsistency: 0,
          interactionPatterns: {
            averageFormCompletionTime: 0,
            typingSpeed: 0,
            mouseMovements: []
          }
        },
        lastActivity: new Date()
      };
    } catch (error) {
      console.error('Error getting user trust profile:', error);
      return {
        userId,
        totalReports: 0,
        verifiedReports: 0,
        averageVerificationScore: 0.5,
        trustLevel: 'new',
        riskFactors: ['profile_error'],
        behaviorPattern: {
          reportingFrequency: 0,
          timePatterns: [],
          locationConsistency: 0,
          deviceConsistency: 0,
          interactionPatterns: {
            averageFormCompletionTime: 0,
            typingSpeed: 0,
            mouseMovements: []
          }
        },
        lastActivity: new Date()
      };
    }
  }

  private static async getUserBehaviorBaseline(userId: string): Promise<any> {
    // Get user's historical behavior patterns
    const profile = await this.getUserTrustProfile(userId);
    return profile.behaviorPattern;
  }

  private static async getExpectedCompletionTime(userId: string): Promise<{ min: number; max: number }> {
    const profile = await this.getUserTrustProfile(userId);
    const avgTime = profile.behaviorPattern.interactionPatterns.averageFormCompletionTime;
    
    return {
      min: Math.max(30000, avgTime * 0.5), // At least 30 seconds
      max: Math.min(300000, avgTime * 2) // At most 5 minutes
    };
  }

  private static async updateUserTrustProfile(userId: string, verificationResult: VerificationResult): Promise<void> {
    try {
      const currentProfile = await this.getUserTrustProfile(userId);
      
      const updatedProfile: UserTrustProfile = {
        ...currentProfile,
        totalReports: currentProfile.totalReports + 1,
        verifiedReports: currentProfile.verifiedReports + (verificationResult.isVerified ? 1 : 0),
        averageVerificationScore: (currentProfile.averageVerificationScore * currentProfile.totalReports + verificationResult.score) / (currentProfile.totalReports + 1),
        trustLevel: this.calculateTrustLevel(currentProfile.totalReports + 1, currentProfile.verifiedReports + (verificationResult.isVerified ? 1 : 0)),
        lastActivity: new Date()
      };

      await addDoc(collection(db, 'user_trust_profiles'), updatedProfile);
    } catch (error) {
      console.error('Error updating user trust profile:', error);
    }
  }

  private static calculateTrustLevel(totalReports: number, verifiedReports: number): UserTrustProfile['trustLevel'] {
    const verificationRate = totalReports > 0 ? verifiedReports / totalReports : 0;
    
    if (totalReports < 5) return 'new';
    if (verificationRate >= 0.9 && totalReports >= 20) return 'platinum';
    if (verificationRate >= 0.8 && totalReports >= 15) return 'gold';
    if (verificationRate >= 0.7 && totalReports >= 10) return 'silver';
    if (verificationRate >= 0.6) return 'bronze';
    return 'new';
  }
}
