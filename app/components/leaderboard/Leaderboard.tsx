import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLeaderboard } from '../../hooks/useLeaderboard';
import { LeaderboardService, UserContribution } from '../../services/leaderboardService';
import { LinearGradient } from 'expo-linear-gradient';

interface LeaderboardProps {
  showTopOnly?: boolean;
  onUserPress?: (user: UserContribution) => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ 
  showTopOnly = true, 
  onUserPress 
}) => {
  const [showAll, setShowAll] = useState(!showTopOnly);
  const [refreshing, setRefreshing] = useState(false);

  const {
    contributors,
    stats,
    currentUserRanking,
    loading,
    error,
    refreshLeaderboard,
    loadMore,
    hasMore
  } = useLeaderboard({
    limit: showAll ? 0 : 10,
    realTime: true
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshLeaderboard();
    setRefreshing(false);
  };

  const handleViewAll = () => {
    setShowAll(true);
  };

  const handleViewTop10 = () => {
    setShowAll(false);
  };

  const getBadgeIcon = (badge?: 'gold' | 'silver' | 'bronze') => {
    const badgeInfo = LeaderboardService.getBadgeInfo(badge);
    if (!badgeInfo) return null;

    return (
      <MaterialCommunityIcons
        name={badgeInfo.icon as any}
        size={24}
        color={badgeInfo.color}
        style={styles.badgeIcon}
      />
    );
  };

  const renderUserItem = (user: UserContribution, index: number) => {
    const isCurrentUser = currentUserRanking?.userId === user.userId;

    return (
      <TouchableOpacity
        key={user.userId}
        style={[
          styles.userItem,
          isCurrentUser && styles.currentUserItem,
          user.badge && styles.badgeUserItem
        ]}
        onPress={() => onUserPress?.(user)}
        activeOpacity={0.7}
      >
        {user.badge && (
          <LinearGradient
            colors={
              user.badge === 'gold' 
                ? ['#FFD700', '#FFA500'] 
                : user.badge === 'silver'
                ? ['#C0C0C0', '#A0A0A0']
                : ['#CD7F32', '#8B4513']
            }
            style={styles.badgeGradient}
          />
        )}
        
        <View style={styles.rankContainer}>
          <Text style={[
            styles.rankText,
            user.badge && styles.badgeRankText
          ]}>
            #{user.rank}
          </Text>
          {getBadgeIcon(user.badge)}
        </View>

        <View style={styles.avatarContainer}>
          {user.photoURL ? (
            <Image source={{ uri: user.photoURL }} style={styles.avatar} />
          ) : (
            <View style={styles.defaultAvatar}>
              <MaterialCommunityIcons
                name="account"
                size={24}
                color="#666"
              />
            </View>
          )}
        </View>

        <View style={styles.userInfo}>
          <Text style={[
            styles.userName,
            isCurrentUser && styles.currentUserName
          ]}>
            {user.displayName || user.userEmail?.split('@')[0] || 'Anonymous'}
            {isCurrentUser && ' (You)'}
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="file-document" size={16} color="#666" />
              <Text style={styles.statText}>{user.reportCount} reports</Text>
            </View>
            {user.resolvedCount > 0 && (
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#4CAF50" />
                <Text style={styles.statText}>{user.resolvedCount} resolved</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.scoreContainer}>
          <Text style={styles.scoreText}>{user.totalScore}</Text>
          <Text style={styles.scoreLabel}>points</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderStats = () => {
    if (!stats) return null;

    return (
      <View style={styles.statsContainer}>
        <Text style={styles.statsTitle}>Community Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <MaterialCommunityIcons name="account-group" size={24} color="#FF9933" />
            <Text style={styles.statCardNumber}>{stats.totalUsers}</Text>
            <Text style={styles.statCardLabel}>Contributors</Text>
          </View>
          <View style={styles.statCard}>
            <MaterialCommunityIcons name="file-document-multiple" size={24} color="#FF9933" />
            <Text style={styles.statCardNumber}>{stats.totalReports}</Text>
            <Text style={styles.statCardLabel}>Total Reports</Text>
          </View>
          <View style={styles.statCard}>
            <MaterialCommunityIcons name="chart-line" size={24} color="#FF9933" />
            <Text style={styles.statCardNumber}>{stats.averageReportsPerUser}</Text>
            <Text style={styles.statCardLabel}>Avg per User</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderCurrentUserRanking = () => {
    if (!currentUserRanking) return null;

    return (
      <View style={styles.currentUserCard}>
        <Text style={styles.currentUserTitle}>Your Ranking</Text>
        <View style={styles.currentUserStats}>
          <View style={styles.currentUserRank}>
            <Text style={styles.currentUserRankNumber}>#{currentUserRanking.rank}</Text>
            {getBadgeIcon(currentUserRanking.badge)}
          </View>
          <View style={styles.currentUserDetails}>
            <Text style={styles.currentUserReports}>
              {currentUserRanking.reportCount} reports submitted
            </Text>
            <Text style={styles.currentUserScore}>
              {currentUserRanking.totalScore} points earned
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading && contributors.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF9933" />
        <Text style={styles.loadingText}>Loading leaderboard...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={48} color="#F44336" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refreshLeaderboard}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#FF9933']}
          tintColor="#FF9933"
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <MaterialCommunityIcons name="trophy" size={32} color="#FFD700" />
        <Text style={styles.title}>Leaderboard</Text>
        <Text style={styles.subtitle}>Top Contributors</Text>
      </View>

      {/* Current User Ranking */}
      {renderCurrentUserRanking()}

      {/* Stats */}
      {renderStats()}

      {/* Toggle Buttons */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, !showAll && styles.activeToggleButton]}
          onPress={handleViewTop10}
        >
          <Text style={[styles.toggleButtonText, !showAll && styles.activeToggleButtonText]}>
            Top 10
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, showAll && styles.activeToggleButton]}
          onPress={handleViewAll}
        >
          <Text style={[styles.toggleButtonText, showAll && styles.activeToggleButtonText]}>
            View All
          </Text>
        </TouchableOpacity>
      </View>

      {/* Contributors List */}
      <View style={styles.listContainer}>
        {contributors.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="trophy-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>No contributors yet</Text>
            <Text style={styles.emptySubtext}>Be the first to report an issue!</Text>
          </View>
        ) : (
          contributors.map((user, index) => renderUserItem(user, index))
        )}
      </View>

      {/* Load More Button */}
      {showAll && hasMore && (
        <TouchableOpacity style={styles.loadMoreButton} onPress={loadMore}>
          <Text style={styles.loadMoreButtonText}>Load More</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#F44336',
    textAlign: 'center',
    marginVertical: 16,
  },
  retryButton: {
    backgroundColor: '#FF9933',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFF',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  currentUserCard: {
    backgroundColor: '#FFF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  currentUserTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  currentUserStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentUserRank: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  currentUserRankNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF9933',
    marginRight: 8,
  },
  currentUserDetails: {
    flex: 1,
  },
  currentUserReports: {
    fontSize: 16,
    color: '#333',
    marginBottom: 4,
  },
  currentUserScore: {
    fontSize: 14,
    color: '#666',
  },
  statsContainer: {
    backgroundColor: '#FFF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statCard: {
    alignItems: 'center',
    flex: 1,
  },
  statCardNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statCardLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  toggleContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 6,
  },
  activeToggleButton: {
    backgroundColor: '#FF9933',
  },
  toggleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  activeToggleButtonText: {
    color: '#FFF',
  },
  listContainer: {
    paddingHorizontal: 16,
  },
  userItem: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  currentUserItem: {
    borderWidth: 2,
    borderColor: '#FF9933',
  },
  badgeUserItem: {
    borderWidth: 2,
  },
  badgeGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  rankContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    minWidth: 60,
  },
  rankText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  badgeRankText: {
    color: '#FF9933',
  },
  badgeIcon: {
    marginLeft: 4,
  },
  avatarContainer: {
    marginRight: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  defaultAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  currentUserName: {
    color: '#FF9933',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  statText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FF9933',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 48,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  loadMoreButton: {
    backgroundColor: '#FF9933',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  loadMoreButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default Leaderboard;
