import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { DrawerContentScrollView, DrawerItemList } from '@react-navigation/drawer';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { auth } from './config/firebase';
import { signOut } from 'firebase/auth';

const CustomDrawerContent = (props: any) => {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login'); // Redirect to login after logout
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <DrawerContentScrollView {...props} contentContainerStyle={{ backgroundColor: '#FF9933' }}>
        <View style={styles.header}>
          <MaterialCommunityIcons name="shield-check" size={50} color="#FFF" />
          <Text style={styles.headerTitle}>Seva Track</Text>
          <Text style={styles.headerSubtitle}>Govt. of Jharkhand</Text>
        </View>
        <View style={{ backgroundColor: '#FFF', paddingTop: 10 }}>
          <DrawerItemList {...props} />
        </View>
        <TouchableOpacity onPress={() => router.push("/chatbot")} style={styles.footer}>
  <Text style={styles.footerText}>Chatbot</Text>
</TouchableOpacity>

<TouchableOpacity onPress={() => router.push("/classify-image")} style={styles.footer}>
  <Text style={styles.footerText}>Image Classification</Text>
</TouchableOpacity>

      </DrawerContentScrollView>
      <TouchableOpacity style={styles.footer} onPress={handleLogout}>
        <View style={styles.footerContent}>
          <MaterialCommunityIcons name="logout" size={22} color="#444" />
          <Text style={styles.footerText}>Sign Out</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 10,
  },
  headerSubtitle: {
    color: '#FFF',
    fontSize: 14,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#CCC',
  },
  footerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 15,
    marginLeft: 10,
    color: '#444'
  },
});

export default CustomDrawerContent;
