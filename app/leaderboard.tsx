import React from 'react';
import { View, StyleSheet } from 'react-native';
import Leaderboard from './components/leaderboard/Leaderboard';
import { UserContribution } from './services/leaderboardService';

export default function LeaderboardPage() {
  const handleUserPress = (user: UserContribution) => {
    // Future: Navigate to user profile or show user details
    console.log('User pressed:', user);
  };

  return (
    <View style={styles.container}>
      <Leaderboard 
        showTopOnly={false}
        onUserPress={handleUserPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
});
