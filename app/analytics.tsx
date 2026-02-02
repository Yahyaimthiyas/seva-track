import React, { useState, useCallback, useMemo, memo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenWrapper from './screenwrapper';
import OptimizedFirebaseService from './services/optimizedFirebaseService';
import { ErrorBoundary } from './utils/errorBoundary';
import { Card } from './components/ui/Card';
import { ChartSkeleton } from './components/ui/SkeletonLoader';
import { FeedbackAnalytics } from './components/analytics/FeedbackAnalytics';

interface AnalyticsData {
  totalReports: number;
  statusBreakdown: { [key: string]: number };
  categoryBreakdown: { [key: string]: number };
  severityBreakdown: { [key: string]: number };
  areaBreakdown: { [key: string]: number };
}

const BarChart = memo(({ data, title, colors }: { data: { [key: string]: number }, title: string, colors: { [key: string]: string } }) => {
  const maxValue = useMemo(() => Math.max(...Object.values(data), 1), [data]);
  const scaleLines = useMemo(() => [0.25, 0.5, 0.75, 1].map(ratio => ratio * maxValue), [maxValue]);

  return (
    <Card style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>{title}</Text>
      </View>
      <View style={styles.chartContainer}>
        {/* Background Scale Grid */}
        <View style={styles.scaleGrid}>
          {scaleLines.map((value, index) => (
            <View 
              key={index} 
              style={[
                styles.scaleLine, 
                { bottom: (value / maxValue) * 120 }
              ]} 
            />
          ))}
        </View>
        
        {/* Scale Labels */}
        <View style={styles.scaleLabels}>
          {scaleLines.map((value, index) => (
            <Text 
              key={index} 
              style={[
                styles.scaleLabel, 
                { bottom: (value / maxValue) * 120 - 6 }
              ]}
            >
              {Math.round(value)}
            </Text>
          ))}
        </View>

        {/* Bars */}
        <View style={styles.barsContainer}>
          {Object.entries(data).map(([key, value]) => {
            const barHeight = Math.max((value / maxValue) * 120, 4);
            const baseColor = colors[key] || '#4A90E2';
            
            return (
              <View key={key} style={styles.barContainer}>
                <View style={styles.barWrapper}>
                  <View 
                    style={[
                      styles.bar, 
                      { 
                        height: barHeight,
                        backgroundColor: baseColor
                      }
                    ]} 
                  />
                </View>
                <Text style={styles.barLabel} numberOfLines={2}>{key}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </Card>
  );
});

BarChart.displayName = 'BarChart';

export default function Analytics() {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>({
    totalReports: 0,
    statusBreakdown: {},
    categoryBreakdown: {},
    severityBreakdown: {},
    areaBreakdown: {}
  });
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async (forceRefresh: boolean = false) => {
    try {
      setLoading(true);
      
      // Use optimized Firebase service with caching
      const analyticsData = await OptimizedFirebaseService.getAnalyticsData(!forceRefresh);
      setAnalyticsData(analyticsData);
      
    } catch (error) {
      console.error('Error loading analytics:', error);
      // Set empty analytics data on error
      setAnalyticsData({
        totalReports: 0,
        statusBreakdown: {},
        categoryBreakdown: {},
        severityBreakdown: {},
        areaBreakdown: {}
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics])
  );

  const statusColors = {
    'Submitted': '#4A90E2',
    'In Progress': '#7ED321',
    'Resolved': '#50E3C2',
    'Pending': '#F5A623'
  };

  const categoryColors = {
    'pothole': '#4A90E2',
    'waste': '#7ED321',
    'streetlight': '#F5A623',
    'water leak': '#50E3C2',
    'graffiti': '#9013FE',
    'Other': '#8E8E93'
  };

  const severityColors = {
    'high': '#FF3B30',
    'medium': '#FF9500',
    'low': '#34C759'
  };

  const areaColors = {
    'Ranchi': '#4A90E2',
    'Dhanbad': '#7ED321',
    'Jamshedpur': '#50E3C2',
    'Bokaro': '#F5A623',
    'Deoghar': '#9013FE',
    'Other Districts': '#8E8E93'
  };

  if (loading) {
    return (
      <ErrorBoundary>
        <ScreenWrapper>
          <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <Text style={styles.title}>📊 Analytics Dashboard</Text>
              <Text style={styles.subtitle}>Comprehensive Report Insights</Text>
            </View>
            
            {/* Skeleton loading for charts */}
            <View style={styles.skeletonContainer}>
              {Array.from({ length: 4 }).map((_, index) => (
                <ChartSkeleton key={index} />
              ))}
            </View>
          </ScrollView>
        </ScreenWrapper>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <ScreenWrapper>
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>📊 Analytics Dashboard</Text>
            <Text style={styles.subtitle}>Comprehensive Report Insights</Text>
          </View>
          
          {/* Summary Cards Grid */}
          <View style={styles.summaryGrid}>
            <View style={[styles.summaryCard, { backgroundColor: '#4A90E2' }]}>
              <View style={styles.summaryContent}>
                <MaterialCommunityIcons name="chart-line" size={32} color="#fff" />
                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>Total Reports</Text>
                  <Text style={styles.summaryValue}>{analyticsData.totalReports}</Text>
                </View>
              </View>
            </View>

            <View style={[styles.summaryCard, { backgroundColor: '#34C759' }]}>
              <View style={styles.summaryContent}>
                <MaterialCommunityIcons name="check-circle" size={32} color="#fff" />
                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>Resolved</Text>
                  <Text style={styles.summaryValue}>{analyticsData.statusBreakdown['Resolved'] || 0}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Charts Section */}
          <View style={styles.chartsSection}>
            <Text style={styles.sectionTitle}>📈 Detailed Breakdown</Text>
            
            {/* Status Breakdown */}
            <BarChart 
              data={analyticsData.statusBreakdown} 
              title="Reports by Status" 
              colors={statusColors}
            />

            {/* Category Breakdown */}
            <BarChart 
              data={analyticsData.categoryBreakdown} 
              title="Reports by Category" 
              colors={categoryColors}
            />

            {/* Severity Breakdown */}
            <BarChart 
              data={analyticsData.severityBreakdown} 
              title="Reports by Severity" 
              colors={severityColors}
            />

            {/* District Breakdown */}
            <BarChart 
              data={analyticsData.areaBreakdown} 
              title="Reports by District" 
              colors={areaColors}
            />
          </View>

          {/* Feedback Analytics Section */}
          <View style={styles.feedbackSection}>
            <Text style={styles.sectionTitle}>📝 Feedback Analytics</Text>
            <FeedbackAnalytics />
          </View>
        </ScrollView>
      </ScreenWrapper>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    fontFamily: 'System',
    fontWeight: '500',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#2c3e50',
    textAlign: 'center',
    fontFamily: 'System',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: '#7f8c8d',
    textAlign: 'center',
    marginTop: 8,
    fontFamily: 'System',
    fontWeight: '400',
  },
  summaryGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 20,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  summaryContent: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 90,
  },
  summaryText: {
    marginLeft: 16,
    flex: 1,
  },
  summaryTitle: {
    fontSize: 13,
    color: '#fff',
    marginBottom: 4,
    fontFamily: 'System',
    fontWeight: '500',
    opacity: 0.95,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'System',
  },
  chartsSection: {
    paddingHorizontal: 16,
    marginTop: 32,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 20,
    fontFamily: 'System',
    letterSpacing: -0.3,
  },
  chartCard: {
    marginBottom: 20,
    borderRadius: 12,
    backgroundColor: '#fff',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    overflow: 'hidden',
  },
  chartHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    fontFamily: 'System',
  },
  chartContainer: {
    position: 'relative',
    height: 180,
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 10,
  },
  scaleGrid: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 120,
    bottom: 40,
  },
  scaleLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#E5E5E5',
    opacity: 0.6,
  },
  scaleLabels: {
    position: 'absolute',
    left: 5,
    height: 120,
    bottom: 40,
    width: 30,
  },
  scaleLabel: {
    position: 'absolute',
    fontSize: 9,
    color: '#999',
    fontFamily: 'System',
    fontWeight: '400',
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 120,
    marginTop: 20,
    marginLeft: 30,
    marginRight: 10,
  },
  barContainer: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 2,
  },
  barWrapper: {
    height: 120,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  bar: {
    width: '80%',
    minHeight: 4,
    borderRadius: 4,
  },
  barLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    fontFamily: 'System',
    fontWeight: '500',
    lineHeight: 13,
  },
  skeletonContainer: {
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  feedbackSection: {
    marginTop: 32,
  },
});
