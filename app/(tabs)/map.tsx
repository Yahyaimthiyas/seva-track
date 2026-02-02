import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import ScreenWrapper from '../screenwrapper';
import { MapPage } from '../components/pages/MapPage';
import { Report } from '../services/firestoreReportService';
import { theme } from '../design/theme';

/**
 * Map Tab Screen
 * Shows all reports live on an interactive map with full controls
 */
function MapScreen() {
  const router = useRouter();

  /**
   * Handle report press from map
   */
  const handleReportPress = (report: Report) => {
    // Navigate to report detail page
    router.push(`/report-detail/${report.id}` as any);
  };

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <MapPage
          title="Live Reports Map"
          showHeader={true}
          showCreateButton={true}
          onReportPress={handleReportPress}
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
});

export default MapScreen;
