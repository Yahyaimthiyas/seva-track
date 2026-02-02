import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Dimensions } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import { LocationService } from '../../services/locationService';
import { ImageGeoTagService } from '../../services/imageGeoTagService';

const { width, height } = Dimensions.get('window');

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  timestamp?: Date;
}

interface SimpleGeoTagCameraProps {
  onPhotoTaken: (uri: string) => void;
  onVideoRecorded: (uri: string) => void;
  onClose: () => void;
  mode: 'photo' | 'video';
}

export const SimpleGeoTagCamera: React.FC<SimpleGeoTagCameraProps> = ({
  onPhotoTaken,
  onVideoRecorded,
  onClose,
  mode
}) => {
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  const [isRecording, setIsRecording] = useState(false);
  const [location, setLocation] = useState<LocationData | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);
      
      const isEnabled = await LocationService.isLocationEnabled();
      if (!isEnabled) {
        Alert.alert('Location Services Disabled', 'Please enable location services in your device settings.');
        return;
      }

      const locationPermission = await LocationService.requestLocationPermission();
      if (!locationPermission.granted) {
        Alert.alert('Permission Required', 'Location access is required for geo-tagging.');
        return;
      }

      const locationData = await LocationService.getCurrentLocation({
        accuracy: Location.Accuracy.Balanced,
        timeout: 15000
      });

      if (locationData) {
        setLocation({
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          address: locationData.address,
          timestamp: new Date()
        });
      }
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Location Error', 'Failed to get current location for geo-tagging.');
    } finally {
      setLocationLoading(false);
    }
  };

  // Use the service methods for formatting
  const formatCoordinate = ImageGeoTagService.formatCoordinate;
  const formatTimestamp = ImageGeoTagService.formatTimestamp;
  const getShortAddress = ImageGeoTagService.getShortAddress;

  const addGeoTagToImage = async (imageUri: string): Promise<string> => {
    if (!location) return imageUri;

    try {
      // Use the dedicated geo-tag service to add overlay
      const geoTaggedImage = await ImageGeoTagService.addGeoTagToImage(imageUri, location);
      return geoTaggedImage;
    } catch (error) {
      console.error('Error adding geo-tag:', error);
      // Fallback to canvas method
      try {
        const fallbackImage = await ImageGeoTagService.addGeoTagToImageWithCanvas(imageUri, location);
        return fallbackImage;
      } catch (fallbackError) {
        console.error('Fallback geo-tag method also failed:', fallbackError);
        return imageUri; // Return original if all methods fail
      }
    }
  };

  const takePhoto = async () => {
    if (!cameraRef.current || !location) {
      Alert.alert('Error', 'Camera or location not ready');
      return;
    }

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        base64: false,
        skipProcessing: false,
      });

      if (photo && photo.uri) {
        console.log('Photo captured successfully:', photo.uri);
        
        // Add geo-tag information to the image
        const geoTaggedPhoto = await addGeoTagToImage(photo.uri);
        onPhotoTaken(geoTaggedPhoto);
      } else {
        throw new Error('Failed to capture photo');
      }
    } catch (error: any) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo: ' + (error?.message || 'Unknown error'));
    }
  };

  const startVideoRecording = async () => {
    if (!cameraRef.current || !location) {
      Alert.alert('Error', 'Camera or location not ready');
      return;
    }

    try {
      setIsRecording(true);
      console.log('Starting video recording...');
      
      const video = await cameraRef.current.recordAsync({
        maxDuration: 60000,
      });

      if (video && video.uri) {
        console.log('Video recorded successfully:', video.uri);
        onVideoRecorded(video.uri);
      } else {
        throw new Error('Failed to record video');
      }
    } catch (error: any) {
      console.error('Error recording video:', error);
      Alert.alert('Error', 'Failed to record video: ' + (error?.message || 'Unknown error'));
    } finally {
      setIsRecording(false);
    }
  };

  const stopVideoRecording = async () => {
    if (cameraRef.current && isRecording) {
      try {
        console.log('Stopping video recording...');
        await cameraRef.current.stopRecording();
      } catch (error: any) {
        console.error('Error stopping video recording:', error);
      }
    }
  };

  const toggleCameraFacing = () => {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  };

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>We need your permission to show the camera</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.button}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView 
        style={styles.camera} 
        facing={facing}
        ref={cameraRef}
      />
      
      {/* Overlay Container */}
      <View style={styles.overlayContainer}>
        {/* Header Controls */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <MaterialCommunityIcons name="close" size={30} color="white" />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.modeText}>
              {mode === 'photo' ? '📸 Photo' : '🎥 Video'}
            </Text>
            {locationLoading && (
              <Text style={styles.locationStatus}>📍 Getting location...</Text>
            )}
            {location && !locationLoading && (
              <Text style={styles.locationStatus}>📍 Location ready</Text>
            )}
          </View>

          <TouchableOpacity onPress={toggleCameraFacing} style={styles.headerButton}>
            <MaterialCommunityIcons name="camera-flip" size={30} color="white" />
          </TouchableOpacity>
        </View>

        {/* Simple Geo-tag Display */}
        {location && (
          <View style={styles.geoTagDisplay}>
            <View style={styles.geoTagContent}>
              <Text style={styles.geoTagHeader}>📍 GPS Map Camera</Text>
              <Text style={styles.geoTagAddress}>
                {getShortAddress(location.address || '')}
              </Text>
              <Text style={styles.geoTagCoords}>
                Lat {formatCoordinate(location.latitude, true)}
              </Text>
              <Text style={styles.geoTagCoords}>
                Long {formatCoordinate(location.longitude, false)}
              </Text>
              <Text style={styles.geoTagTime}>
                {formatTimestamp(location.timestamp || new Date())}
              </Text>
            </View>
          </View>
        )}

        {/* Bottom Controls */}
        <View style={styles.controls}>
          {mode === 'photo' ? (
            <TouchableOpacity
              onPress={takePhoto}
              style={[styles.captureButton, !location && styles.captureButtonDisabled]}
              disabled={!location}
            >
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={isRecording ? stopVideoRecording : startVideoRecording}
              style={[
                styles.captureButton,
                isRecording && styles.recordingButton,
                !location && styles.captureButtonDisabled
              ]}
              disabled={!location}
            >
              <View style={[
                styles.captureButtonInner,
                isRecording && styles.recordingButtonInner
              ]} />
            </TouchableOpacity>
          )}
        </View>

        {/* Recording indicator */}
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>REC</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  message: {
    textAlign: 'center',
    paddingBottom: 10,
    color: 'white',
  },
  camera: {
    flex: 1,
  },
  overlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    pointerEvents: 'box-none',
  },
  headerButton: {
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 25,
    pointerEvents: 'auto',
  },
  headerCenter: {
    alignItems: 'center',
  },
  modeText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  locationStatus: {
    color: 'white',
    fontSize: 12,
    marginTop: 4,
    opacity: 0.8,
  },
  geoTagDisplay: {
    position: 'absolute',
    bottom: 120,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderRadius: 8,
    padding: 12,
  },
  geoTagContent: {
    alignItems: 'flex-start',
  },
  geoTagHeader: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  geoTagAddress: {
    color: 'white',
    fontSize: 12,
    marginBottom: 2,
  },
  geoTagCoords: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'monospace',
  },
  geoTagTime: {
    color: 'white',
    fontSize: 9,
    fontFamily: 'monospace',
    marginTop: 2,
    opacity: 0.9,
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    pointerEvents: 'auto',
  },
  captureButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'white',
  },
  recordingButton: {
    backgroundColor: '#ff4444',
  },
  recordingButtonInner: {
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: '#ff4444',
  },
  recordingIndicator: {
    position: 'absolute',
    top: 100,
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 68, 68, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'white',
    marginRight: 6,
  },
  recordingText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    margin: 20,
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
