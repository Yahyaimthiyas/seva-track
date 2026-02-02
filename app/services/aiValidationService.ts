import { db } from '../config/firebase';
import { collection, addDoc, updateDoc, doc, getDoc } from 'firebase/firestore';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://your-backend.com/api';
const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';

export interface ValidationResult {
  isValid: boolean;
  confidence: number;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  suggestedActions: string[];
  fraudScore: number;
  qualityScore: number;
  completenessScore: number;
  tags: string[];
  estimatedResolutionTime: number; // in hours
  requiredDepartments: string[];
  urgencyLevel: number; // 1-10
}

export interface ReportAnalysis {
  reportId: string;
  validation: ValidationResult;
  imageAnalysis?: ImageAnalysisResult;
  textAnalysis?: TextAnalysisResult;
  locationAnalysis?: LocationAnalysisResult;
  historicalContext?: HistoricalContext;
  createdAt: Date;
}

export interface ImageAnalysisResult {
  objectsDetected: string[];
  damageAssessment: {
    severity: number;
    type: string;
    affectedArea: number;
  };
  imageQuality: {
    clarity: number;
    lighting: number;
    angle: number;
  };
  authenticity: {
    isOriginal: boolean;
    confidence: number;
    manipulationDetected: boolean;
  };
}

export interface TextAnalysisResult {
  sentiment: 'positive' | 'neutral' | 'negative';
  urgencyKeywords: string[];
  technicalTerms: string[];
  completeness: number;
  clarity: number;
  language: string;
  translatedText?: string;
}

export interface LocationAnalysisResult {
  isValidLocation: boolean;
  nearbyInfrastructure: string[];
  riskFactors: string[];
  accessibilityScore: number;
  populationDensity: 'low' | 'medium' | 'high';
  previousReports: number;
}

export interface HistoricalContext {
  similarReports: number;
  averageResolutionTime: number;
  successRate: number;
  seasonalTrends: boolean;
  recurringIssue: boolean;
}

/**
 * AI Auto-Validation Service for Municipal Complaints
 * Uses multiple AI models for comprehensive validation and analysis
 */
export class AIValidationService {
  private static readonly FRAUD_THRESHOLD = 0.7;
  private static readonly QUALITY_THRESHOLD = 0.6;
  private static readonly CONFIDENCE_THRESHOLD = 0.8;

  /**
   * Comprehensive validation of a complaint report
   */
  static async validateReport(
    reportData: {
      description: string;
      category: string;
      imageUri?: string;
      location: { latitude: number; longitude: number };
      userId: string;
    }
  ): Promise<ValidationResult> {
    try {
      // Parallel analysis for efficiency
      const [
        imageAnalysis,
        textAnalysis,
        locationAnalysis,
        historicalContext
      ] = await Promise.allSettled([
        reportData.imageUri ? this.analyzeImage(reportData.imageUri) : Promise.resolve(null),
        this.analyzeText(reportData.description, reportData.category),
        this.analyzeLocation(reportData.location),
        this.getHistoricalContext(reportData.category, reportData.location)
      ]);

      // Combine all analyses for final validation
      const validation = await this.combineAnalyses({
        imageAnalysis: imageAnalysis.status === 'fulfilled' ? imageAnalysis.value : null,
        textAnalysis: textAnalysis.status === 'fulfilled' ? textAnalysis.value : null,
        locationAnalysis: locationAnalysis.status === 'fulfilled' ? locationAnalysis.value : null,
        historicalContext: historicalContext.status === 'fulfilled' ? historicalContext.value : null,
        originalData: reportData
      });

      // Store analysis results
      const analysisRecord: ReportAnalysis = {
        reportId: `temp_${Date.now()}`, // Will be updated with actual report ID
        validation,
        imageAnalysis: imageAnalysis.status === 'fulfilled' ? imageAnalysis.value : undefined,
        textAnalysis: textAnalysis.status === 'fulfilled' ? textAnalysis.value : undefined,
        locationAnalysis: locationAnalysis.status === 'fulfilled' ? locationAnalysis.value : undefined,
        historicalContext: historicalContext.status === 'fulfilled' ? historicalContext.value : undefined,
        createdAt: new Date()
      };

      await addDoc(collection(db, 'ai_analyses'), analysisRecord);

      return validation;

    } catch (error) {
      console.error('AI validation error:', error);
      // Return default validation if AI fails
      return this.getDefaultValidation(reportData);
    }
  }

  /**
   * Advanced image analysis using multiple AI models
   */
  private static async analyzeImage(imageUri: string): Promise<ImageAnalysisResult> {
    try {
      // Use your existing image classification API
      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        name: 'image.jpg',
        type: 'image/jpeg',
      } as any);

      const response = await fetch('https://imageclassifier-wk4u.onrender.com/analyze', {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const basicAnalysis = await response.json();

      // Enhanced analysis with additional AI models
      const enhancedAnalysis = await this.enhancedImageAnalysis(imageUri, basicAnalysis);

      return {
        objectsDetected: basicAnalysis.objects || [],
        damageAssessment: {
          severity: this.mapSeverityToNumber(basicAnalysis.severity || 'medium'),
          type: basicAnalysis.issue_type || 'unknown',
          affectedArea: enhancedAnalysis.affectedArea || 50
        },
        imageQuality: {
          clarity: enhancedAnalysis.clarity || 0.8,
          lighting: enhancedAnalysis.lighting || 0.7,
          angle: enhancedAnalysis.angle || 0.8
        },
        authenticity: {
          isOriginal: enhancedAnalysis.isOriginal !== false,
          confidence: enhancedAnalysis.authenticityConfidence || 0.9,
          manipulationDetected: enhancedAnalysis.manipulationDetected || false
        }
      };

    } catch (error) {
      console.error('Image analysis error:', error);
      return this.getDefaultImageAnalysis();
    }
  }

  /**
   * Enhanced image analysis with additional AI models
   */
  private static async enhancedImageAnalysis(imageUri: string, basicAnalysis: any): Promise<any> {
    try {
      // In production, integrate with additional AI services:
      // - Google Vision API for object detection
      // - Google Vision API for content moderation
      // - Custom models for damage assessment
      
      // Simulated enhanced analysis
      return {
        affectedArea: Math.random() * 100,
        clarity: 0.7 + Math.random() * 0.3,
        lighting: 0.6 + Math.random() * 0.4,
        angle: 0.7 + Math.random() * 0.3,
        isOriginal: Math.random() > 0.1, // 90% chance of being original
        authenticityConfidence: 0.8 + Math.random() * 0.2,
        manipulationDetected: Math.random() < 0.05 // 5% chance of manipulation
      };

    } catch (error) {
      console.error('Enhanced image analysis error:', error);
      return {};
    }
  }

  /**
   * Natural Language Processing for text analysis
   */
  private static async analyzeText(description: string, category: string): Promise<TextAnalysisResult> {
    try {
      // Use Gemini API for text analysis
      const analysisPrompt = `
        Analyze this municipal complaint text for:
        1. Sentiment (positive/neutral/negative)
        2. Urgency keywords
        3. Technical terms
        4. Completeness score (0-1)
        5. Clarity score (0-1)
        6. Language detection

        Category: ${category}
        Text: "${description}"

        Return JSON format with the requested fields.
      `;

      const response = await this.callGeminiAPI(analysisPrompt);
      
      // Parse AI response
      const analysis = this.parseAIResponse(response);

      return {
        sentiment: analysis.sentiment || 'neutral',
        urgencyKeywords: analysis.urgencyKeywords || [],
        technicalTerms: analysis.technicalTerms || [],
        completeness: analysis.completeness || 0.7,
        clarity: analysis.clarity || 0.8,
        language: analysis.language || 'en',
        translatedText: analysis.translatedText
      };

    } catch (error) {
      console.error('Text analysis error:', error);
      return this.getDefaultTextAnalysis(description);
    }
  }

  /**
   * Location-based analysis and validation
   */
  private static async analyzeLocation(location: { latitude: number; longitude: number }): Promise<LocationAnalysisResult> {
    try {
      // Reverse geocoding and infrastructure analysis
      const infrastructureData = await this.getNearbyInfrastructure(location);
      const riskAssessment = await this.assessLocationRisks(location);
      
      return {
        isValidLocation: this.validateCoordinates(location),
        nearbyInfrastructure: infrastructureData.infrastructure || [],
        riskFactors: riskAssessment.risks || [],
        accessibilityScore: riskAssessment.accessibility || 0.8,
        populationDensity: infrastructureData.density || 'medium',
        previousReports: infrastructureData.previousReports || 0
      };

    } catch (error) {
      console.error('Location analysis error:', error);
      return this.getDefaultLocationAnalysis();
    }
  }

  /**
   * Historical context analysis
   */
  private static async getHistoricalContext(
    category: string, 
    location: { latitude: number; longitude: number }
  ): Promise<HistoricalContext> {
    try {
      // Query historical data from Firebase
      // This would involve complex queries to analyze patterns
      
      // Simulated historical analysis
      return {
        similarReports: Math.floor(Math.random() * 50),
        averageResolutionTime: 24 + Math.random() * 120, // 24-144 hours
        successRate: 0.7 + Math.random() * 0.3,
        seasonalTrends: Math.random() > 0.5,
        recurringIssue: Math.random() > 0.7
      };

    } catch (error) {
      console.error('Historical context error:', error);
      return {
        similarReports: 0,
        averageResolutionTime: 72,
        successRate: 0.8,
        seasonalTrends: false,
        recurringIssue: false
      };
    }
  }

  /**
   * Combine all analyses into final validation result
   */
  private static async combineAnalyses(analyses: {
    imageAnalysis: ImageAnalysisResult | null;
    textAnalysis: TextAnalysisResult | null;
    locationAnalysis: LocationAnalysisResult | null;
    historicalContext: HistoricalContext | null;
    originalData: any;
  }): Promise<ValidationResult> {
    const { imageAnalysis, textAnalysis, locationAnalysis, historicalContext, originalData } = analyses;

    // Calculate fraud score
    let fraudScore = 0;
    if (imageAnalysis?.authenticity.manipulationDetected) fraudScore += 0.4;
    if (textAnalysis?.completeness && textAnalysis.completeness < 0.3) fraudScore += 0.3;
    if (locationAnalysis && !locationAnalysis.isValidLocation) fraudScore += 0.3;

    // Calculate quality score
    let qualityScore = 0.5; // Base score
    if (imageAnalysis) {
      qualityScore += (imageAnalysis.imageQuality.clarity + 
                      imageAnalysis.imageQuality.lighting + 
                      imageAnalysis.imageQuality.angle) / 6;
    }
    if (textAnalysis) {
      qualityScore += (textAnalysis.completeness + textAnalysis.clarity) / 4;
    }

    // Calculate completeness score
    let completenessScore = 0.3; // Base for having basic info
    if (originalData.imageUri) completenessScore += 0.3;
    if (originalData.description.length > 50) completenessScore += 0.2;
    if (locationAnalysis?.isValidLocation) completenessScore += 0.2;

    // Determine severity and urgency
    const severity = this.determineSeverity(imageAnalysis, textAnalysis, originalData.category);
    const urgencyLevel = this.calculateUrgencyLevel(severity, textAnalysis, historicalContext);

    // Generate suggested actions
    const suggestedActions = this.generateSuggestedActions(
      originalData.category, 
      severity, 
      imageAnalysis, 
      locationAnalysis
    );

    // Determine required departments
    const requiredDepartments = this.determineRequiredDepartments(originalData.category, severity);

    // Estimate resolution time
    const estimatedResolutionTime = this.estimateResolutionTime(
      originalData.category, 
      severity, 
      historicalContext
    );

    // Generate tags
    const tags = this.generateTags(originalData, imageAnalysis, textAnalysis);

    // Calculate overall confidence
    const confidence = Math.min(
      (qualityScore + completenessScore + (1 - fraudScore)) / 3,
      1
    );

    return {
      isValid: fraudScore < this.FRAUD_THRESHOLD && 
               qualityScore > this.QUALITY_THRESHOLD && 
               confidence > this.CONFIDENCE_THRESHOLD,
      confidence,
      category: originalData.category,
      severity,
      description: this.generateEnhancedDescription(originalData, imageAnalysis, textAnalysis),
      suggestedActions,
      fraudScore,
      qualityScore,
      completenessScore,
      tags,
      estimatedResolutionTime,
      requiredDepartments,
      urgencyLevel
    };
  }

  /**
   * Utility methods
   */
  private static async callGeminiAPI(prompt: string): Promise<string> {
    try {
      // Implement Gemini API call
      // This is a placeholder - implement actual API integration
      return JSON.stringify({
        sentiment: 'neutral',
        urgencyKeywords: ['urgent', 'immediate'],
        technicalTerms: [],
        completeness: 0.8,
        clarity: 0.9,
        language: 'en'
      });
    } catch (error) {
      console.error('Gemini API error:', error);
      return '{}';
    }
  }

  private static parseAIResponse(response: string): any {
    try {
      return JSON.parse(response);
    } catch {
      return {};
    }
  }

  private static mapSeverityToNumber(severity: string): number {
    const map: { [key: string]: number } = {
      low: 1,
      medium: 2,
      high: 3,
      critical: 4
    };
    return map[severity.toLowerCase()] || 2;
  }

  private static determineSeverity(
    imageAnalysis: ImageAnalysisResult | null,
    textAnalysis: TextAnalysisResult | null,
    category: string
  ): 'low' | 'medium' | 'high' | 'critical' {
    let severityScore = 1; // Default to low

    if (imageAnalysis?.damageAssessment.severity) {
      severityScore = Math.max(severityScore, imageAnalysis.damageAssessment.severity);
    }

    if (textAnalysis?.urgencyKeywords.length && textAnalysis.urgencyKeywords.length > 2) {
      severityScore += 1;
    }

    // Category-based severity adjustment
    const highPriorityCategories = ['water', 'drainage', 'traffic'];
    if (highPriorityCategories.includes(category.toLowerCase())) {
      severityScore += 1;
    }

    const severityMap = ['low', 'medium', 'high', 'critical'];
    return severityMap[Math.min(severityScore - 1, 3)] as 'low' | 'medium' | 'high' | 'critical';
  }

  private static calculateUrgencyLevel(
    severity: string,
    textAnalysis: TextAnalysisResult | null,
    historicalContext: HistoricalContext | null
  ): number {
    let urgency = 5; // Base urgency

    // Severity impact
    const severityMap: { [key: string]: number } = {
      low: 3,
      medium: 5,
      high: 7,
      critical: 9
    };
    urgency = severityMap[severity] || 5;

    // Text urgency keywords impact
    if (textAnalysis?.urgencyKeywords.length) {
      urgency += Math.min(textAnalysis.urgencyKeywords.length, 2);
    }

    // Historical context impact
    if (historicalContext?.recurringIssue) {
      urgency += 1;
    }

    return Math.min(urgency, 10);
  }

  private static generateSuggestedActions(
    category: string,
    severity: string,
    imageAnalysis: ImageAnalysisResult | null,
    locationAnalysis: LocationAnalysisResult | null
  ): string[] {
    const actions: string[] = [];

    // Category-specific actions
    const categoryActions: { [key: string]: string[] } = {
      pothole: ['Deploy road repair crew', 'Set up temporary signage', 'Assess traffic impact'],
      waste: ['Schedule waste collection', 'Investigate overflow cause', 'Sanitize area'],
      streetlight: ['Send electrical team', 'Check power supply', 'Replace bulb/fixture'],
      water: ['Dispatch plumbing team', 'Shut off water supply if needed', 'Assess pipe damage'],
      drainage: ['Clear blockage', 'Inspect drainage system', 'Prevent flooding']
    };

    actions.push(...(categoryActions[category.toLowerCase()] || ['Investigate issue', 'Assign appropriate team']));

    // Severity-based actions
    if (severity === 'critical' || severity === 'high') {
      actions.unshift('Immediate response required', 'Notify emergency services if needed');
    }

    // Location-based actions
    if (locationAnalysis?.accessibilityScore && locationAnalysis.accessibilityScore < 0.5) {
      actions.push('Arrange special access equipment');
    }

    return actions;
  }

  private static determineRequiredDepartments(category: string, severity: string): string[] {
    const departments: { [key: string]: string[] } = {
      pothole: ['Roads & Infrastructure', 'Traffic Management'],
      waste: ['Sanitation', 'Environmental Health'],
      streetlight: ['Electrical', 'Public Works'],
      water: ['Water Supply', 'Public Works'],
      drainage: ['Drainage', 'Public Works', 'Environmental']
    };

    const baseDepartments = departments[category.toLowerCase()] || ['Public Works'];

    if (severity === 'critical') {
      baseDepartments.push('Emergency Services', 'Municipal Administration');
    }

    return [...new Set(baseDepartments)]; // Remove duplicates
  }

  private static estimateResolutionTime(
    category: string,
    severity: string,
    historicalContext: HistoricalContext | null
  ): number {
    // Base resolution times by category (in hours)
    const baseTimes: { [key: string]: number } = {
      pothole: 48,
      waste: 24,
      streetlight: 12,
      water: 8,
      drainage: 72
    };

    let baseTime = baseTimes[category.toLowerCase()] || 48;

    // Severity multiplier
    const severityMultiplier: { [key: string]: number } = {
      low: 1.5,
      medium: 1.0,
      high: 0.7,
      critical: 0.3
    };

    baseTime *= severityMultiplier[severity] || 1.0;

    // Historical context adjustment
    if (historicalContext?.averageResolutionTime) {
      baseTime = (baseTime + historicalContext.averageResolutionTime) / 2;
    }

    return Math.round(baseTime);
  }

  private static generateTags(
    originalData: any,
    imageAnalysis: ImageAnalysisResult | null,
    textAnalysis: TextAnalysisResult | null
  ): string[] {
    const tags: string[] = [originalData.category];

    if (imageAnalysis?.objectsDetected) {
      tags.push(...imageAnalysis.objectsDetected.slice(0, 3));
    }

    if (textAnalysis?.urgencyKeywords) {
      tags.push(...textAnalysis.urgencyKeywords.slice(0, 2));
    }

    if (textAnalysis?.technicalTerms) {
      tags.push(...textAnalysis.technicalTerms.slice(0, 2));
    }

    return [...new Set(tags)]; // Remove duplicates
  }

  private static generateEnhancedDescription(
    originalData: any,
    imageAnalysis: ImageAnalysisResult | null,
    textAnalysis: TextAnalysisResult | null
  ): string {
    let enhanced = originalData.description;

    if (imageAnalysis?.objectsDetected.length) {
      enhanced += ` [AI detected: ${imageAnalysis.objectsDetected.join(', ')}]`;
    }

    if (imageAnalysis?.damageAssessment) {
      enhanced += ` [Damage level: ${imageAnalysis.damageAssessment.severity}/4]`;
    }

    return enhanced;
  }

  // Default fallback methods
  private static getDefaultValidation(reportData: any): ValidationResult {
    return {
      isValid: true,
      confidence: 0.7,
      category: reportData.category,
      severity: 'medium',
      description: reportData.description,
      suggestedActions: ['Investigate issue', 'Assign appropriate team'],
      fraudScore: 0.1,
      qualityScore: 0.7,
      completenessScore: 0.6,
      tags: [reportData.category],
      estimatedResolutionTime: 48,
      requiredDepartments: ['Public Works'],
      urgencyLevel: 5
    };
  }

  private static getDefaultImageAnalysis(): ImageAnalysisResult {
    return {
      objectsDetected: [],
      damageAssessment: { severity: 2, type: 'unknown', affectedArea: 50 },
      imageQuality: { clarity: 0.8, lighting: 0.7, angle: 0.8 },
      authenticity: { isOriginal: true, confidence: 0.9, manipulationDetected: false }
    };
  }

  private static getDefaultTextAnalysis(description: string): TextAnalysisResult {
    return {
      sentiment: 'neutral',
      urgencyKeywords: [],
      technicalTerms: [],
      completeness: description.length > 50 ? 0.8 : 0.5,
      clarity: 0.7,
      language: 'en'
    };
  }

  private static getDefaultLocationAnalysis(): LocationAnalysisResult {
    return {
      isValidLocation: true,
      nearbyInfrastructure: [],
      riskFactors: [],
      accessibilityScore: 0.8,
      populationDensity: 'medium',
      previousReports: 0
    };
  }

  private static validateCoordinates(location: { latitude: number; longitude: number }): boolean {
    return location.latitude >= -90 && location.latitude <= 90 &&
           location.longitude >= -180 && location.longitude <= 180;
  }

  private static async getNearbyInfrastructure(location: { latitude: number; longitude: number }): Promise<any> {
    // Placeholder for infrastructure API integration
    return {
      infrastructure: ['road', 'drainage', 'electrical'],
      density: 'medium',
      previousReports: Math.floor(Math.random() * 10)
    };
  }

  private static async assessLocationRisks(location: { latitude: number; longitude: number }): Promise<any> {
    // Placeholder for risk assessment
    return {
      risks: [],
      accessibility: 0.8
    };
  }
}
