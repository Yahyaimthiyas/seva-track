import React, { useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FeedbackStats } from '../../services/feedbackService';
import { useFeedbackStats } from '../../hooks/useFeedback';
import { Card } from '../ui/Card';

const { width: screenWidth } = Dimensions.get('window');

interface FeedbackBarChartProps {
  data: { [key: string]: number };
  title: string;
  colors: { [key: string]: string };
  showAverage?: boolean;
  averageData?: { [key: string]: number };
}

const FeedbackBarChart = memo(({ 
  data, 
  title, 
  colors, 
  showAverage = false, 
  averageData 
}: FeedbackBarChartProps) => {
  const maxValue = Math.max(...Object.values(data), 1);
  const scaleLines = [0.25, 0.5, 0.75, 1].map(ratio => ratio * maxValue);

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
            const averageRating = showAverage && averageData ? averageData[key] : 0;
            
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
                  {showAverage && averageRating > 0 && (
                    <View style={styles.averageIndicator}>
                      <View style={styles.starRating}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <MaterialCommunityIcons
                            key={star}
                            name={star <= averageRating ? 'star' : 'star-outline'}
                            size={8}
                            color={star <= averageRating ? '#FFD700' : '#E0E0E0'}
                          />
                        ))}
                      </View>
                      <Text style={styles.averageText}>
                        {averageRating.toFixed(1)}
                      </Text>
                    </View>
                  )}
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

FeedbackBarChart.displayName = 'FeedbackBarChart';

interface RatingDistributionChartProps {
  distribution: { [key: number]: number };
  totalFeedbacks: number;
}

const RatingDistributionChart = memo(({ distribution, totalFeedbacks }: RatingDistributionChartProps) => {
  const maxCount = Math.max(...Object.values(distribution), 1);

  return (
    <Card style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>Rating Distribution</Text>
        <Text style={styles.chartSubtitle}>Total: {totalFeedbacks} feedbacks</Text>
      </View>
      <View style={styles.ratingDistributionContainer}>
        {[5, 4, 3, 2, 1].map((rating) => {
          const count = distribution[rating] || 0;
          const percentage = totalFeedbacks > 0 ? (count / totalFeedbacks) * 100 : 0;
          const barWidth = totalFeedbacks > 0 ? (count / maxCount) * 200 : 0;
          
          return (
            <View key={rating} style={styles.ratingRow}>
              <View style={styles.ratingLabel}>
                <Text style={styles.ratingNumber}>{rating}</Text>
                <MaterialCommunityIcons name="star" size={16} color="#FFD700" />
              </View>
              <View style={styles.ratingBarContainer}>
                <View 
                  style={[
                    styles.ratingBar, 
                    { 
                      width: barWidth,
                      backgroundColor: rating >= 4 ? '#34C759' : rating >= 3 ? '#FFCC00' : rating >= 2 ? '#FF9500' : '#FF3B30'
                    }
                  ]} 
                />
              </View>
              <View style={styles.ratingStats}>
                <Text style={styles.ratingCount}>{count}</Text>
                <Text style={styles.ratingPercentage}>({percentage.toFixed(1)}%)</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
});

RatingDistributionChart.displayName = 'RatingDistributionChart';

interface TopRatedReportsProps {
  topReports: {
    reportId: string;
    reportTitle: string;
    averageRating: number;
    feedbackCount: number;
  }[];
}

const TopRatedReports = memo(({ topReports }: TopRatedReportsProps) => {
  return (
    <Card style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>🏆 Top Rated Resolutions</Text>
        <Text style={styles.chartSubtitle}>Best performing reports</Text>
      </View>
      <View style={styles.topReportsContainer}>
        {topReports.slice(0, 5).map((report, index) => (
          <View key={report.reportId} style={styles.topReportItem}>
            <View style={styles.rankBadge}>
              <Text style={styles.rankText}>#{index + 1}</Text>
            </View>
            <View style={styles.reportInfo}>
              <Text style={styles.reportTitle} numberOfLines={2}>
                {report.reportTitle}
              </Text>
              <View style={styles.reportStats}>
                <View style={styles.ratingDisplay}>
                  <MaterialCommunityIcons name="star" size={16} color="#FFD700" />
                  <Text style={styles.ratingValue}>
                    {report.averageRating.toFixed(1)}
                  </Text>
                </View>
                <Text style={styles.feedbackCount}>
                  {report.feedbackCount} feedback{report.feedbackCount !== 1 ? 's' : ''}
                </Text>
              </View>
            </View>
          </View>
        ))}
        {topReports.length === 0 && (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="trophy-outline" size={48} color="#E0E0E0" />
            <Text style={styles.emptyText}>No rated reports yet</Text>
          </View>
        )}
      </View>
    </Card>
  );
});

TopRatedReports.displayName = 'TopRatedReports';

interface FeedbackSummaryCardsProps {
  stats: FeedbackStats;
}

const FeedbackSummaryCards = memo(({ stats }: FeedbackSummaryCardsProps) => {
  return (
    <View style={styles.summaryGrid}>
      <View style={[styles.summaryCard, { backgroundColor: '#4A90E2' }]}>
        <View style={styles.summaryContent}>
          <MaterialCommunityIcons name="comment-text" size={32} color="#fff" />
          <View style={styles.summaryText}>
            <Text style={styles.summaryTitle}>Total Feedback</Text>
            <Text style={styles.summaryValue}>{stats.totalFeedbacks}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.summaryCard, { backgroundColor: '#34C759' }]}>
        <View style={styles.summaryContent}>
          <MaterialCommunityIcons name="star" size={32} color="#fff" />
          <View style={styles.summaryText}>
            <Text style={styles.summaryTitle}>Avg Rating</Text>
            <Text style={styles.summaryValue}>
              {stats.averageRating > 0 ? stats.averageRating.toFixed(1) : 'N/A'}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.summaryCard, { backgroundColor: '#FF9500' }]}>
        <View style={styles.summaryContent}>
          <MaterialCommunityIcons name="office-building" size={32} color="#fff" />
          <View style={styles.summaryText}>
            <Text style={styles.summaryTitle}>Departments</Text>
            <Text style={styles.summaryValue}>{Object.keys(stats.byDepartment).length}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.summaryCard, { backgroundColor: '#9013FE' }]}>
        <View style={styles.summaryContent}>
          <MaterialCommunityIcons name="trophy" size={32} color="#fff" />
          <View style={styles.summaryText}>
            <Text style={styles.summaryTitle}>Top Reports</Text>
            <Text style={styles.summaryValue}>{stats.topRatedReports.length}</Text>
          </View>
        </View>
      </View>
    </View>
  );
});

FeedbackSummaryCards.displayName = 'FeedbackSummaryCards';

export const FeedbackAnalytics: React.FC = () => {
  const { stats, loading, error, refreshStats } = useFeedbackStats();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshStats();
    setRefreshing(false);
  }, [refreshStats]);

  const departmentColors = {
    'Public Works Department': '#4A90E2',
    'Electrical Department': '#7ED321',
    'Water Supply Department': '#50E3C2',
    'Sanitation Department': '#F5A623',
    'Urban Development': '#9013FE',
    'Municipal Corporation': '#FF6B6B',
    'Traffic Police': '#4ECDC4',
    'General Administration': '#8E8E93'
  };

  const categoryColors = {
    'pothole': '#4A90E2',
    'streetlight': '#7ED321',
    'water': '#50E3C2',
    'drainage': '#F5A623',
    'waste': '#9013FE',
    'electricity': '#FF6B6B',
    'construction': '#4ECDC4',
    'graffiti': '#FF9500',
    'traffic': '#34C759',
    'other': '#8E8E93'
  };

  if (loading && !stats) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF9933" />
        <Text style={styles.loadingText}>Loading feedback analytics...</Text>
      </View>
    );
  }

  if (error && !stats) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={64} color="#FF3B30" />
        <Text style={styles.errorTitle}>Failed to Load Analytics</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!stats || stats.totalFeedbacks === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialCommunityIcons name="comment-text-outline" size={64} color="#E0E0E0" />
        <Text style={styles.emptyTitle}>No Feedback Data</Text>
        <Text style={styles.emptySubtitle}>
          Feedback analytics will appear here once users start providing feedback on resolved reports.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Summary Cards */}
      <FeedbackSummaryCards stats={stats} />

      {/* Rating Distribution */}
      <RatingDistributionChart 
        distribution={stats.ratingDistribution} 
        totalFeedbacks={stats.totalFeedbacks}
      />

      {/* Department Performance */}
      <FeedbackBarChart
        data={Object.fromEntries(
          Object.entries(stats.byDepartment).map(([dept, data]) => [dept, data.count])
        )}
        title="Feedback by Department"
        colors={departmentColors}
        showAverage={true}
        averageData={Object.fromEntries(
          Object.entries(stats.byDepartment).map(([dept, data]) => [dept, data.averageRating])
        )}
      />

      {/* Category Performance */}
      <FeedbackBarChart
        data={Object.fromEntries(
          Object.entries(stats.byCategory).map(([category, data]) => [category, data.count])
        )}
        title="Feedback by Category"
        colors={categoryColors}
        showAverage={true}
        averageData={Object.fromEntries(
          Object.entries(stats.byCategory).map(([category, data]) => [category, data.averageRating])
        )}
      />

      {/* Top Rated Reports */}
      <TopRatedReports topReports={stats.topRatedReports} />

      {/* Refresh Button */}
      <TouchableOpacity 
        style={styles.refreshButton} 
        onPress={handleRefresh}
        disabled={refreshing}
      >
        {refreshing ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <>
            <MaterialCommunityIcons name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.refreshButtonText}>Refresh Data</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 40,
    paddingVertical: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: '#FF9933',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2C3E50',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginTop: 20,
    gap: 12,
  },
  summaryCard: {
    width: (screenWidth - 44) / 2,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  summaryContent: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 80,
  },
  summaryText: {
    marginLeft: 12,
    flex: 1,
  },
  summaryTitle: {
    fontSize: 12,
    color: '#fff',
    marginBottom: 4,
    fontWeight: '500',
    opacity: 0.95,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
  },
  chartCard: {
    marginHorizontal: 16,
    marginTop: 20,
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
  },
  chartSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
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
    fontWeight: '500',
    lineHeight: 13,
  },
  averageIndicator: {
    position: 'absolute',
    top: -25,
    alignItems: 'center',
  },
  starRating: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  averageText: {
    fontSize: 8,
    color: '#666',
    fontWeight: '600',
  },
  ratingDistributionContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  ratingLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 40,
  },
  ratingNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 4,
  },
  ratingBarContainer: {
    flex: 1,
    height: 20,
    backgroundColor: '#F0F0F0',
    borderRadius: 10,
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  ratingBar: {
    height: '100%',
    borderRadius: 10,
  },
  ratingStats: {
    width: 60,
    alignItems: 'flex-end',
  },
  ratingCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  ratingPercentage: {
    fontSize: 12,
    color: '#666',
  },
  topReportsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  topReportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF9933',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  reportInfo: {
    flex: 1,
  },
  reportTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    lineHeight: 18,
  },
  reportStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 4,
  },
  feedbackCount: {
    fontSize: 12,
    color: '#666',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 12,
  },
  refreshButton: {
    backgroundColor: '#FF9933',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginHorizontal: 16,
    marginVertical: 20,
    borderRadius: 8,
    gap: 8,
  },
  refreshButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
