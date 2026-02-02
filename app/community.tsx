import React from 'react';
import { View, StyleSheet } from 'react-native';
import ScreenWrapper from './screenwrapper';
import { CommunityPage } from './components/pages/CommunityPage';
import { theme } from './design/theme';

/**
 * Community Screen
 * Shows community reports by district with upvoting and verification features
 */
function CommunityScreen() {
  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <CommunityPage />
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

export default CommunityScreen;
