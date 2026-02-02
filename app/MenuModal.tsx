import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { signOut as firebaseSignOut } from 'firebase/auth';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { auth } from './config/firebase';

export default function MenuModal() {
  const router = useRouter();

  const handleClose = () => {
    router.back();
  };

  const handleSignOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      console.error('SignOut error', e);
    } finally {
      router.replace('/login');
    }
  };

  return (
    <View style={styles.container}>
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View style={styles.sheet}>
        <LinearGradient colors={["#FF9933", "#FFFFFF", "#138808"]} style={styles.header}>
          <Text style={styles.headerTitle}>Seva Track</Text>
        </LinearGradient>

        <View style={styles.items}>
          <TouchableOpacity style={styles.item} onPress={() => { router.replace('/home'); }}>
            <MaterialCommunityIcons name="home-outline" size={20} color="#333" />
            <Text style={styles.itemText}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.item} onPress={() => { router.push('/my-reports'); }}>
            <MaterialCommunityIcons name="format-list-checks" size={20} color="#333" />
            <Text style={styles.itemText}>My Reports</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.item} onPress={() => { router.push('/chatbot'); }}>
            <MaterialCommunityIcons name="chat" size={20} color="#333" />
            <Text style={styles.itemText}>Chatbot</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.item} onPress={() => { router.push('/classify-image'); }}>
            <MaterialCommunityIcons name="image" size={20} color="#333" />
            <Text style={styles.itemText}>Image Classification</Text>
          </TouchableOpacity>

        </View>

        <TouchableOpacity style={styles.signout} onPress={handleSignOut}>
          <MaterialCommunityIcons name="logout" size={20} color="#333" />
          <Text style={styles.signoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)'
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    overflow: 'hidden',
  },
  header: {
    padding: 20,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  items: {
    paddingVertical: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  itemText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  signout: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  signoutText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  }
});
