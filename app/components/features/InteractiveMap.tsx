import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import MapView, { Marker, Callout, Region } from 'react-native-maps';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { db } from '../../config/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useRouter } from 'expo-router';

interface Report {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'resolved';
  location: {
    latitude: number;
    longitude: number;
  };
  image?: string;
  timestamp: string;
  userId: string;
  submittedBy?: string;
}

const CATEGORY_ICONS: { [key: string]: string } = {
  pothole: 'road-variant',
  waste: 'trash-can-outline',
  streetlight: 'lightbulb-on-outline',
  water: 'water-pump',
  graffiti: 'spray',
  other: 'alert-circle-outline',
};

const SEVERITY_COLORS: { [key: string]: string } = {
  low: '#28A745',
  medium: '#FFC107',
  high: '#D9534F',
};

export const InteractiveMap: React.FC = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [region, setRegion] = useState<Region>({
    latitude: 23.3441,
    longitude: 85.3096,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    loadReports();
    getCurrentLocation();
  }, []);

  const loadReports = async () => {
    try {
      // Load reports from Firebase Firestore
      const reportsQuery = query(
        collection(db, "reports"),
        where("location", "!=", null)
      );
      
      const querySnapshot = await getDocs(reportsQuery);
      const firebaseReports = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          title: data.category || 'Unknown Issue',
          description: data.description || '',
          category: data.category || 'other',
          severity: data.severity || 'medium',
          status: data.status || 'pending',
          location: data.location,
          image: data.image,
          timestamp: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          userId: data.userId || 'anonymous',
          submittedBy: data.userId || 'Anonymous'
        };
      });
      
      const validReports = firebaseReports.filter((report: any) => 
        report.location && report.location.latitude && report.location.longitude
      );
      setReports(validReports);
    } catch (error) {
      console.error('Failed to load Firebase reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      setRegion({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      });
    } catch (error) {
      console.error('Failed to get current location:', error);
    }
  };

  const handleMarkerPress = (report: Report) => {
    const reportObj = {
      id: report.id,
      title: report.title,
      status: report.status,
      color: SEVERITY_COLORS[report.severity] || '#FF9933',
      location: `${report.location.latitude.toFixed(4)}, ${report.location.longitude.toFixed(4)}`,
      submittedAt: report.timestamp,
      description: report.description,
    };

    router.push({
      pathname: '/report-detail',
      params: { report: JSON.stringify(reportObj) }
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF9933" />
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        region={region}
        onRegionChangeComplete={setRegion}
        showsUserLocation={true}
        showsMyLocationButton={true}
      >
        {reports.map((report) => (
          <Marker
            key={report.id}
            coordinate={{
              latitude: report.location.latitude,
              longitude: report.location.longitude,
            }}
            onPress={() => handleMarkerPress(report)}
          >
            <View style={[
              styles.markerContainer,
              { backgroundColor: SEVERITY_COLORS[report.severity] || '#FF9933' }
            ]}>
              <MaterialCommunityIcons
                name={CATEGORY_ICONS[report.category] as any}
                size={20}
                color="#fff"
              />
            </View>
            
            <Callout>
              <View style={styles.calloutContent}>
                <Text style={styles.calloutTitle} numberOfLines={1}>
                  {report.title}
                </Text>
                <Text style={styles.calloutDescription} numberOfLines={2}>
                  {report.description}
                </Text>
                <Text style={styles.calloutStatus}>
                  {report.severity.toUpperCase()} • {report.status}
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{reports.length}</Text>
          <Text style={styles.statLabel}>Reports</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>
            {reports.filter(r => r.status === 'pending').length}
          </Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>
            {reports.filter(r => r.status === 'resolved').length}
          </Text>
          <Text style={styles.statLabel}>Resolved</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666666',
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  calloutContent: {
    padding: 12,
    minWidth: 180,
  },
  calloutTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 4,
  },
  calloutDescription: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 8,
  },
  calloutStatus: {
    fontSize: 12,
    fontWeight: '500',
    color: '#FF9933',
  },
  statsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF9933',
  },
  statLabel: {
    fontSize: 12,
    color: '#666666',
    marginTop: 4,
  },
});
