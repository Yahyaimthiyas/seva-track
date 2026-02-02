import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { FirebaseDebugger } from '../../utils/firebaseDebugger';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { theme } from '../../design/theme';

/**
 * Firebase Storage Debug Component
 * Use this to diagnose storage issues
 */
export const FirebaseStorageDebug: React.FC = () => {
  const [diagnosticsResult, setDiagnosticsResult] = useState<any>(null);
  const [testResult, setTestResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorReport, setErrorReport] = useState<string>('');

  const runDiagnostics = async () => {
    setLoading(true);
    try {
      console.log('🔍 Running Firebase Storage Diagnostics...');
      const result = await FirebaseDebugger.runStorageDiagnostics();
      setDiagnosticsResult(result);
      
      if (!result.success) {
        Alert.alert(
          'Issues Found',
          `Found ${result.issues.length} issue(s). Check the results below for details.`,
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('All Good!', 'No issues found with Firebase Storage setup.');
      }
    } catch (error: any) {
      Alert.alert('Diagnostics Failed', error.message);
      console.error('Diagnostics error:', error);
    } finally {
      setLoading(false);
    }
  };

  const testImageUpload = async () => {
    setLoading(true);
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant photo library access to test image upload.');
        return;
      }

      // Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        console.log('🖼️ Testing image upload...');
        const testResult = await FirebaseDebugger.testImageUpload(result.assets[0].uri);
        setTestResult(testResult);
        
        if (testResult.success) {
          Alert.alert('Success!', 'Image upload test completed successfully.');
        } else {
          Alert.alert('Upload Failed', testResult.error || 'Unknown error occurred');
        }
      }
    } catch (error: any) {
      Alert.alert('Test Failed', error.message);
      console.error('Image upload test error:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateErrorReport = async () => {
    setLoading(true);
    try {
      console.log('📋 Generating error report...');
      const report = await FirebaseDebugger.generateErrorReport();
      setErrorReport(report);
      
      Alert.alert(
        'Error Report Generated',
        'The report has been generated. You can share it with developers for debugging.',
        [
          { text: 'View Report', onPress: () => {} },
          { text: 'Share Report', onPress: () => shareErrorReport(report) },
          { text: 'OK' }
        ]
      );
    } catch (error: any) {
      Alert.alert('Report Generation Failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  const shareErrorReport = async (report: string) => {
    try {
      await Share.share({
        message: report,
        title: 'Firebase Storage Error Report'
      });
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  const renderDiagnosticsResult = () => {
    if (!diagnosticsResult) return null;

    return (
      <Card style={styles.resultCard}>
        <Text style={styles.resultTitle}>
          {diagnosticsResult.success ? '✅ Diagnostics Passed' : '❌ Issues Found'}
        </Text>
        
        {diagnosticsResult.issues.length > 0 && (
          <View style={styles.issuesContainer}>
            <Text style={styles.sectionTitle}>Issues:</Text>
            {diagnosticsResult.issues.map((issue: string, index: number) => (
              <Text key={index} style={styles.issueText}>• {issue}</Text>
            ))}
          </View>
        )}

        {diagnosticsResult.recommendations.length > 0 && (
          <View style={styles.recommendationsContainer}>
            <Text style={styles.sectionTitle}>Recommendations:</Text>
            {diagnosticsResult.recommendations.map((rec: string, index: number) => (
              <Text key={index} style={styles.recommendationText}>• {rec}</Text>
            ))}
          </View>
        )}
      </Card>
    );
  };

  const renderTestResult = () => {
    if (!testResult) return null;

    return (
      <Card style={styles.resultCard}>
        <Text style={styles.resultTitle}>
          {testResult.success ? '✅ Upload Test Passed' : '❌ Upload Test Failed'}
        </Text>
        
        {testResult.error && (
          <Text style={styles.errorText}>Error: {testResult.error}</Text>
        )}

        <View style={styles.detailsContainer}>
          <Text style={styles.sectionTitle}>Details:</Text>
          <Text style={styles.detailText}>
            {JSON.stringify(testResult.details, null, 2)}
          </Text>
        </View>
      </Card>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.headerCard}>
        <View style={styles.header}>
          <MaterialCommunityIcons name="bug" size={32} color={theme.colors.primary.green} />
          <Text style={styles.headerTitle}>Firebase Storage Debugger</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          Use this tool to diagnose Firebase Storage issues and test functionality.
        </Text>
      </Card>

      <Card style={styles.actionsCard}>
        <Text style={styles.sectionTitle}>Diagnostic Actions</Text>
        
        <Button
          title="Run Storage Diagnostics"
          onPress={runDiagnostics}
          loading={loading}
          icon="magnify"
          style={styles.actionButton}
        />

        <Button
          title="Test Image Upload"
          onPress={testImageUpload}
          loading={loading}
          icon="upload"
          variant="secondary"
          style={styles.actionButton}
        />

        <Button
          title="Generate Error Report"
          onPress={generateErrorReport}
          loading={loading}
          icon="file-document"
          variant="outline"
          style={styles.actionButton}
        />
      </Card>

      {renderDiagnosticsResult()}
      {renderTestResult()}

      {errorReport && (
        <Card style={styles.reportCard}>
          <Text style={styles.sectionTitle}>Error Report</Text>
          <ScrollView style={styles.reportScroll} nestedScrollEnabled>
            <Text style={styles.reportText}>{errorReport}</Text>
          </ScrollView>
          <Button
            title="Share Report"
            onPress={() => shareErrorReport(errorReport)}
            size="sm"
            style={styles.shareButton}
          />
        </Card>
      )}

      <Card style={styles.infoCard}>
        <Text style={styles.infoTitle}>Common Issues & Solutions</Text>
        
        <View style={styles.infoItem}>
          <Text style={styles.infoItemTitle}>🔐 Authentication Issues</Text>
          <Text style={styles.infoItemText}>
            Make sure you're signed in before uploading files. Check Firebase Auth configuration.
          </Text>
        </View>

        <View style={styles.infoItem}>
          <Text style={styles.infoItemTitle}>📋 Storage Rules</Text>
          <Text style={styles.infoItemText}>
            Verify Firebase Storage rules allow authenticated users to read/write files.
          </Text>
        </View>

        <View style={styles.infoItem}>
          <Text style={styles.infoItemTitle}>🌐 Network Issues</Text>
          <Text style={styles.infoItemText}>
            Check internet connection and Firebase project configuration.
          </Text>
        </View>

        <View style={styles.infoItem}>
          <Text style={styles.infoItemTitle}>⚙️ Configuration</Text>
          <Text style={styles.infoItemText}>
            Ensure storageBucket is properly set in Firebase config.
          </Text>
        </View>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  headerCard: {
    margin: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginLeft: theme.spacing.md,
  },
  headerSubtitle: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 20,
  },
  actionsCard: {
    margin: theme.spacing.md,
    marginTop: 0,
  },
  sectionTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  actionButton: {
    marginBottom: theme.spacing.sm,
  },
  resultCard: {
    margin: theme.spacing.md,
    marginTop: 0,
  },
  resultTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
  },
  issuesContainer: {
    marginBottom: theme.spacing.md,
  },
  issueText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.semantic.error,
    marginBottom: theme.spacing.xs,
  },
  recommendationsContainer: {
    marginBottom: theme.spacing.md,
  },
  recommendationText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.primary.green,
    marginBottom: theme.spacing.xs,
  },
  errorText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.semantic.error,
    marginBottom: theme.spacing.md,
  },
  detailsContainer: {
    marginTop: theme.spacing.md,
  },
  detailText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    fontFamily: 'monospace',
    backgroundColor: theme.colors.background.tertiary,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
  },
  reportCard: {
    margin: theme.spacing.md,
    marginTop: 0,
  },
  reportScroll: {
    maxHeight: 200,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.sm,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  reportText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    fontFamily: 'monospace',
  },
  shareButton: {
    alignSelf: 'flex-start',
  },
  infoCard: {
    margin: theme.spacing.md,
    marginTop: 0,
  },
  infoTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  infoItem: {
    marginBottom: theme.spacing.md,
  },
  infoItemTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  infoItemText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    lineHeight: 18,
  },
});

export default FirebaseStorageDebug;
