import React, { useContext, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, TouchableWithoutFeedback } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MenuContext } from './menuContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { auth } from './config/firebase';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

export default function SideMenu() {
  const { isOpen, close } = useContext(MenuContext);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const translateX = React.useRef(new Animated.Value(-width)).current;
  const [visible, setVisible] = useState(isOpen);

  useEffect(() => {
    // compute overlay width dynamically
    const overlayWidth = Math.min(width * 0.9, 420);

    if (isOpen) {
      // ensure mounted then animate in
      setVisible(true);
      // start from off-screen at overlayWidth
      translateX.setValue(-overlayWidth);
      Animated.timing(translateX, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      // animate out then unmount
      Animated.timing(translateX, {
        toValue: -overlayWidth,
        duration: 260,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }
  }, [isOpen, translateX]);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error(e);
    } finally {
      close();
      router.replace('/login');
    }
  };

  if (!visible) return null;

  // dynamic sizing
  const headerHeight = Math.round(100 + (insets.top || 0));
  const overlayWidth = Math.min(width * 0.9, 420);
  const titleSize = overlayWidth < 360 ? 16 : 18;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={close}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <Animated.View style={[styles.overlay, { transform: [{ translateX }], width: overlayWidth }] }>
        <LinearGradient
          colors={[ 'rgba(255,153,51,0.95)', 'rgba(255,255,255,0.85)', 'rgba(19,136,8,0.95)' ]}
          start={[0,0]}
          end={[1,0]}
          style={[styles.gradientBackground, { height: headerHeight }]}
        >
          <View style={[styles.headerContent, { paddingTop: Math.max(12, insets.top) + 16, height: headerHeight }] }>
            <Text
              style={[styles.title, { fontSize: titleSize, flex: 1, marginRight: 12 }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Seva Track
            </Text>
            <TouchableOpacity onPress={close}>
              <MaterialCommunityIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <TouchableOpacity style={styles.item} onPress={() => { close(); router.replace('/home'); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="home-outline" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Home</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/my-reports'); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="format-list-checks" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>My Reports</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/community' as any); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="account-group" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Community</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/chatbot'); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="chat" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Chatbot</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/map'); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="map" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Map</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/analytics'); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="chart-bar" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Analytics</Text>
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity style={styles.item} onPress={() => { close(); router.push('/leaderboard' as any); }}>
            <View style={styles.iconWrapper}>
              <MaterialCommunityIcons name="trophy" size={20} color="#333" />
            </View>
            <Text style={styles.itemText}>Leaderboard</Text>
          </TouchableOpacity>

        </View>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.signout} onPress={handleSignOut}>
            <MaterialCommunityIcons name="logout" size={20} color="#333" />
            <Text style={styles.signoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: width * 0.85,
    backgroundColor: '#fff',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    zIndex: 1000,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)'
  },
  gradientBackground: {
    width: '100%',
    height: 110,
    overflow: 'hidden',
  },
  headerContent: {
    paddingTop: 20,
    paddingHorizontal: 16,
    height: 110,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  header: {
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    // kept for fallback
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    paddingTop: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 8,
    width: '100%',
  },
  itemText: {
    marginLeft: 12,
    fontSize: 17,
    color: '#222',
    fontWeight: '600',
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.03)'
  },
  separator: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.06)',
    marginVertical: 8,
    marginLeft: 46
  },
  footer: {
    marginTop: 'auto',
    padding: 20,
  },
  signout: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  signoutText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
});
