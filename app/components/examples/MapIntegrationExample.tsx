import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LiveReportsMap } from '../maps/LiveReportsMap';
import { MapPage } from '../pages/MapPage';
import { Report } from '../../services/firestoreReportService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';

const { height } = Dimensions.get('window');

/**
 * Map Integration Examples
 * Shows different ways to use the map components
 */
export const MapIntegrationExample: React.FC = () => {
  const [showFullMap, setShowFullMap] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  /**
   * Handle report selection
   */
  const handleReportPress = (report: Report) => {
    setSelectedReport(report);
    console.log('Report selected:', report.title);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Map Integration Examples</Text>

      {/* Example 1: Full Screen Map */}
      <Card style={styles.exampleCard}>
        <Text style={styles.exampleTitle}>1. Full Screen Map</Text>
        <Text style={styles.exampleDescription}>
          Complete map page with all controls, filters, and legend
        </Text>
        <Button
          title="Open Full Map"
          onPress={() => setShowFullMap(true)}
          style={styles.exampleButton}
        />
      </Card>

      {/* Example 2: Mini Map Widget */}
      <Card style={styles.exampleCard}>
        <Text style={styles.exampleTitle}>2. Mini Map Widget</Text>
        <Text style={styles.exampleDescription}>
          Compact map view for embedding in other screens
        </Text>
        <Button
          title="Show Mini Map"
          onPress={() => setShowMiniMap(true)}
          variant="outline"
          style={styles.exampleButton}
        />
      </Card>

      {/* Example 3: Map with Custom Filters */}
      <Card style={styles.exampleCard}>
        <Text style={styles.exampleTitle}>3. Custom Integration</Text>
        <Text style={styles.exampleDescription}>
          Map integrated with custom filters and actions
        </Text>
        <View style={styles.miniMapContainer}>
          <LiveReportsMap
            onReportPress={handleReportPress}
            showFilters={false}
            showUserLocation={true}
          />
          <View style={styles.miniMapOverlay}>
            <TouchableOpacity style={styles.expandButton}>
              <MaterialCommunityIcons name="fullscreen" size={20} color={theme.colors.text.inverse} />
            </TouchableOpacity>
          </View>
        </View>
      </Card>

      {/* Selected Report Info */}
      {selectedReport && (
        <Card style={styles.selectedReportCard}>
          <Text style={styles.selectedReportTitle}>Selected Report</Text>
          <Text style={styles.selectedReportText}>
            {selectedReport.title} - {selectedReport.category}
          </Text>
          <Text style={styles.selectedReportSubtext}>
            Severity: {selectedReport.severity} | Status: {selectedReport.status}
          </Text>
        </Card>
      )}

      {/* Full Screen Map Modal */}
      <Modal
        visible={showFullMap}
        animationType="slide"
        onRequestClose={() => setShowFullMap(false)}
      >
        <View style={styles.fullMapContainer}>
          <View style={styles.fullMapHeader}>
            <Text style={styles.fullMapTitle}>Live Reports Map</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowFullMap(false)}
            >
              <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
            </TouchableOpacity>
          </View>
          
          <MapPage
            showHeader={false}
            showCreateButton={true}
            onReportPress={handleReportPress}
          />
        </View>
      </Modal>

      {/* Mini Map Modal */}
      <Modal
        visible={showMiniMap}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowMiniMap(false)}
      >
        <View style={styles.miniMapModal}>
          <TouchableOpacity
            style={styles.modalBackground}
            onPress={() => setShowMiniMap(false)}
          />
          
          <View style={styles.miniMapContent}>
            <View style={styles.miniMapHeader}>
              <Text style={styles.miniMapTitle}>Reports Near You</Text>
              <TouchableOpacity onPress={() => setShowMiniMap(false)}>
                <MaterialCommunityIcons name="close" size={20} color={theme.colors.text.primary} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.miniMapView}>
              <LiveReportsMap
                onReportPress={handleReportPress}
                showFilters={true}
                showUserLocation={true}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.secondary,
  },
  title: {
    fontSize: theme.typography.fontSize['2xl'],
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xl,
    textAlign: 'center',
  },
  exampleCard: {
    marginBottom: theme.spacing.lg,
  },
  exampleTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  exampleDescription: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.md,
    lineHeight: 20,
  },
  exampleButton: {
    marginTop: theme.spacing.sm,
  },
  miniMapContainer: {
    height: 200,
    borderRadius: theme.borderRadius.md,
    overflow: 'hidden',
    position: 'relative',
  },
  miniMapOverlay: {
    position: 'absolute',
    top: theme.spacing.sm,
    right: theme.spacing.sm,
  },
  expandButton: {
    width: 36,
    height: 36,
    backgroundColor: theme.colors.primary.green,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.md,
  },
  selectedReportCard: {
    backgroundColor: theme.colors.primary.green + '10',
    borderColor: theme.colors.primary.green,
    borderWidth: 1,
  },
  selectedReportTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.primary.green,
    marginBottom: theme.spacing.xs,
  },
  selectedReportText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  selectedReportSubtext: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  fullMapContainer: {
    flex: 1,
    backgroundColor: theme.colors.background.primary,
  },
  fullMapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  fullMapTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  miniMapModal: {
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
  miniMapContent: {
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.lg,
    margin: theme.spacing.lg,
    width: '90%',
    height: height * 0.6,
  },
  miniMapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  miniMapTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  miniMapView: {
    flex: 1,
  },
});

export default MapIntegrationExample;
