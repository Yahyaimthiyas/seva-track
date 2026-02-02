import React from 'react';
import { View, StyleSheet } from 'react-native';
import ScreenWrapper from '../screenwrapper';
import { ReportsPage } from '../components/pages/ReportsPage';
import { theme } from '../design/theme';

/**
 * Reports Tab Screen
 * Shows all submitted reports from the database
 */
function ReportsScreen() {
  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <ReportsPage 
          showUserReportsOnly={false}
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

export default ReportsScreen;
