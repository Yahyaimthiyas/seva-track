import { View, Text, StyleSheet, Image, ScrollView } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenWrapper from "./screenwrapper";

export default function ReportDetail() {
  const { report: reportString } = useLocalSearchParams();
  if (!reportString || typeof reportString !== 'string') {
    return (
      <ScreenWrapper>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Report data is missing or invalid.</Text>
        </View>
      </ScreenWrapper>
    );
  }

  const report = JSON.parse(reportString as string);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  return (
    <ScreenWrapper>
      <ScrollView contentContainerStyle={styles.container}>
        <Image source={{ uri: report.imageUrl }} style={styles.image} />
        
        <View style={styles.content}>
          <View style={[styles.statusBadge, { backgroundColor: report.color }]}>
            <Text style={styles.statusText}>{report.status}</Text>
          </View>

          <Text style={styles.title}>{report.title}</Text>
          
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="map-marker-outline" size={20} color="#666" />
            <Text style={styles.infoText}>{report.location}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="calendar-outline" size={20} color="#666" />
            <Text style={styles.infoText}>Submitted on {formatDate(report.submittedAt)}</Text>
          </View>

          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="account-outline" size={20} color="#666" />
            <Text style={styles.infoText}>Submitted by {report.submittedBy}</Text>
          </View>

          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.description}>{report.description}</Text>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
  },
  image: {
    width: '100%',
    height: 250,
  },
  content: {
    padding: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20, // Pulls the content up over the image
    minHeight: '100%' // Ensure content area fills space
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 10,
  },
  statusText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 16,
    color: '#555',
    marginLeft: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    paddingBottom: 5,
  },
  description: {
    fontSize: 16,
    color: '#444',
    lineHeight: 24,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: '#800000'
  }
});
