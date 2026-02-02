import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LiveReportsMap } from '../maps/LiveReportsMap';
import { Report } from '../../services/firestoreReportService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';

interface MapPageProps {
  showHeader?: boolean;
  showCreateButton?: boolean;
  onReportPress?: (report: Report) => void;
  title?: string;
}

/**
 * Map Page Component
 * Comprehensive map view with live reports and controls
 */
export const MapPage: React.FC<MapPageProps> = ({
  showHeader = true,
  showCreateButton = true,
  onReportPress,
  title = 'Live Reports Map'
}) => {
  const router = useRouter();
  const [showLegend, setShowLegend] = useState(false);

  /**
   * Handle report press
   */
  const handleReportPress = useCallback((report: Report) => {
    if (onReportPress) {
      onReportPress(report);
    } else {
      router.push(`/report-detail/${report.id}` as any);
    }
  }, [onReportPress, router]);

  /**
   * Handle create report
   */
  const handleCreateReport = useCallback(() => {
    router.push('/create-report' as any);
  }, [router]);

  /**
   * Render header
   */
  const renderHeader = () => {
    if (!showHeader) return null;

    return (
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>{title}</Text>
          <TouchableOpacity
            style={styles.legendButton}
            onPress={() => setShowLegend(true)}
          >
            <MaterialCommunityIcons name="help-circle-outline" size={20} color={theme.colors.text.secondary} />
          </TouchableOpacity>
        </View>
        
        {showCreateButton && (
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreateReport}
          >
            <MaterialCommunityIcons name="plus" size={24} color={theme.colors.text.inverse} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  /**
   * Render legend modal
   */
  const renderLegendModal = () => (
    <Modal
      visible={showLegend}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowLegend(false)}
    >
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalBackground}
          onPress={() => setShowLegend(false)}
        />
        
        <View style={styles.legendModal}>
          <View style={styles.legendHeader}>
            <Text style={styles.legendTitle}>Map Legend</Text>
            <TouchableOpacity onPress={() => setShowLegend(false)}>
              <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.legendContent}>
            {/* Severity Legend */}
            <Text style={styles.legendSectionTitle}>Severity Levels</Text>
            <View style={styles.legendSection}>
              <View style={styles.legendItem}>
                <View style={[styles.legendMarker, { backgroundColor: '#8B0000' }]} />
                <Text style={styles.legendText}>Critical - Immediate attention required</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendMarker, { backgroundColor: '#DC3545' }]} />
                <Text style={styles.legendText}>High - Urgent issue</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendMarker, { backgroundColor: '#FF9933' }]} />
                <Text style={styles.legendText}>Medium - Moderate issue</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendMarker, { backgroundColor: '#28A745' }]} />
                <Text style={styles.legendText}>Low - Minor issue</Text>
              </View>
            </View>

            {/* Category Legend */}
            <Text style={styles.legendSectionTitle}>Report Categories</Text>
            <View style={styles.legendSection}>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="lightbulb" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.legendText}>Street Light Issues</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="road-variant" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.legendText}>Road & Pothole Problems</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="delete" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.legendText}>Garbage & Waste</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="water" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.legendText}>Water Supply Issues</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="flash" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.legendText}>Electrical Problems</Text>
              </View>
            </View>

            {/* Controls Legend */}
            <Text style={styles.legendSectionTitle}>Map Controls</Text>
            <View style={styles.legendSection}>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="crosshairs-gps" size={20} color={theme.colors.primary.green} />
                <Text style={styles.legendText}>Center on your location</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="fit-to-page-outline" size={20} color={theme.colors.primary.green} />
                <Text style={styles.legendText}>Fit all reports in view</Text>
              </View>
              <View style={styles.legendItem}>
                <MaterialCommunityIcons name="refresh" size={20} color={theme.colors.primary.green} />
                <Text style={styles.legendText}>Refresh reports data</Text>
              </View>
            </View>

            {/* Instructions */}
            <Card style={styles.instructionsCard}>
              <Text style={styles.instructionsTitle}>How to Use</Text>
              <Text style={styles.instructionsText}>
                • Tap any marker to see report details{'\n'}
                • Use filters to show specific categories{'\n'}
                • Pinch to zoom, drag to pan around{'\n'}
                • Tap "View Details" to see full report{'\n'}
                • Reports update automatically in real-time
              </Text>
            </Card>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      {renderHeader()}

      {/* Map */}
      <LiveReportsMap
        onReportPress={handleReportPress}
        showFilters={true}
        showUserLocation={true}
      />

      {/* Legend Modal */}
      {renderLegendModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.sm,
  },
  legendButton: {
    padding: theme.spacing.xs,
  },
  createButton: {
    width: 44,
    height: 44,
    backgroundColor: theme.colors.primary.green,
    borderRadius: theme.borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.md,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  legendModal: {
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.lg,
    margin: theme.spacing.lg,
    maxHeight: '80%',
    width: '90%',
  },
  legendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  legendTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  legendContent: {
    padding: theme.spacing.lg,
  },
  legendSectionTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  legendSection: {
    marginBottom: theme.spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  legendMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: theme.spacing.md,
  },
  legendText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    flex: 1,
    marginLeft: theme.spacing.sm,
  },
  instructionsCard: {
    marginTop: theme.spacing.lg,
  },
  instructionsTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  instructionsText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    lineHeight: 20,
  },
});

export default MapPage;
