import React from 'react';
import { View, StyleSheet } from 'react-native';
import ScreenWrapper from '../screenwrapper';
import { ReportsPage } from '../components/pages/ReportsPage';
import { theme } from '../design/theme';

/**
 * My Reports Tab Screen
 * Shows only the current user's submitted reports
 */
function MyReportsScreen() {
  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <ReportsPage 
          showUserReportsOnly={true}
          showFilters={true}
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

export default MyReportsScreen;
