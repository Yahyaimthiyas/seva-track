import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLeaderboard } from '../../hooks/useLeaderboard';
import { LeaderboardService, UserContribution } from '../../services/leaderboardService';
import { Card } from '../ui/Card';
import { useRouter } from 'expo-router';

interface LeaderboardWidgetProps {
  onViewAll?: () => void;
}

const LeaderboardWidget: React.FC<LeaderboardWidgetProps> = ({ onViewAll }) => {
  const router = useRouter();
  const { contributors, loading, error } = useLeaderboard({
    limit: 3,
    realTime: true
  });

  const handleViewAll = () => {
    if (onViewAll) {
      onViewAll();
    } else {
      router.push('/leaderboard' as any);
    }
  };

  const getBadgeIcon = (badge?: 'gold' | 'silver' | 'bronze') => {
    const badgeInfo = LeaderboardService.getBadgeInfo(badge);
    if (!badgeInfo) return null;

    return (
      <MaterialCommunityIcons
        name={badgeInfo.icon as any}
        size={16}
        color={badgeInfo.color}
        style={styles.badgeIcon}
      />
    );
  };

  const renderTopContributor = (user: UserContribution, index: number) => {
    return (
      <View key={user.userId} style={styles.contributorItem}>
        <View style={styles.rankContainer}>
          <Text style={[
            styles.rankText,
            index === 0 && styles.goldRank,
            index === 1 && styles.silverRank,
            index === 2 && styles.bronzeRank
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
                size={16}
                color="#666"
              />
            </View>
          )}
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>
            {user.displayName || user.userEmail?.split('@')[0] || 'Anonymous'}
          </Text>
          <Text style={styles.userStats}>
            {user.reportCount} reports
          </Text>
        </View>

        <Text style={styles.scoreText}>{user.totalScore}</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <Card style={styles.container}>
        <View style={styles.header}>
          <MaterialCommunityIcons name="trophy" size={20} color="#FFD700" />
          <Text style={styles.title}>Top Contributors</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#FF9933" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </Card>
    );
  }

  if (error || contributors.length === 0) {
    return (
      <Card style={styles.container}>
        <View style={styles.header}>
          <MaterialCommunityIcons name="trophy" size={20} color="#FFD700" />
          <Text style={styles.title}>Top Contributors</Text>
        </View>
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="trophy-outline" size={32} color="#CCC" />
          <Text style={styles.emptyText}>No contributors yet</Text>
          <Text style={styles.emptySubtext}>Be the first to report!</Text>
        </View>
      </Card>
    );
  }

  return (
    <Card style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <MaterialCommunityIcons name="trophy" size={20} color="#FFD700" />
          <Text style={styles.title}>Top Contributors</Text>
        </View>
        <TouchableOpacity onPress={handleViewAll} style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>View All</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color="#FF9933" />
        </TouchableOpacity>
      </View>

      <View style={styles.contributorsList}>
        {contributors.slice(0, 3).map((user, index) => renderTopContributor(user, index))}
      </View>

      <TouchableOpacity style={styles.fullLeaderboardButton} onPress={handleViewAll}>
        <Text style={styles.fullLeaderboardButtonText}>View Full Leaderboard</Text>
        <MaterialCommunityIcons name="arrow-right" size={16} color="#FF9933" />
      </TouchableOpacity>
    </Card>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    color: '#FF9933',
    fontWeight: '500',
    marginRight: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  contributorsList: {
    marginBottom: 16,
  },
  contributorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  rankContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    minWidth: 40,
  },
  rankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
  },
  goldRank: {
    color: '#FFD700',
  },
  silverRank: {
    color: '#C0C0C0',
  },
  bronzeRank: {
    color: '#CD7F32',
  },
  badgeIcon: {
    marginLeft: 4,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  defaultAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  userStats: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  scoreText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FF9933',
  },
  fullLeaderboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#FFF5F0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF9933',
  },
  fullLeaderboardButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FF9933',
    marginRight: 8,
  },
});

export default LeaderboardWidget;
