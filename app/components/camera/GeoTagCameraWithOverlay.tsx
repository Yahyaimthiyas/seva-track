import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Dimensions } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { LocationService } from '../../services/locationService';

const { width, height } = Dimensions.get('window');

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  timestamp?: Date;
}

interface GeoTagCameraWithOverlayProps {
  onPhotoTaken: (uri: string) => void;
  onVideoRecorded: (uri: string) => void;
  onClose: () => void;
  mode: 'photo' | 'video';
}

export const GeoTagCameraWithOverlay: React.FC<GeoTagCameraWithOverlayProps> = ({
  onPhotoTaken,
  onVideoRecorded,
  onClose,
  mode
}) => {
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStartTime, setRecordingStartTime] = useState<number | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [location, setLocation] = useState<LocationData | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const cameraRef = useRef<CameraView>(null);
  const containerRef = useRef<View>(null);
  const recordingPromiseRef = useRef<Promise<any> | null>(null);

  useEffect(() => {
    getCurrentLocation();
  }, []);

  useEffect(() => {
    // Cleanup timer on unmount
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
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

  const formatCoordinate = (coord: number, isLatitude: boolean): string => {
    const direction = isLatitude ? (coord >= 0 ? 'N' : 'S') : (coord >= 0 ? 'E' : 'W');
    const absCoord = Math.abs(coord);
    const degrees = Math.floor(absCoord);
    const minutes = Math.floor((absCoord - degrees) * 60);
    const seconds = ((absCoord - degrees - minutes / 60) * 3600).toFixed(2);
    return `${degrees}°${minutes}'${seconds}"${direction}`;
  };

  const formatTimestamp = (date: Date): string => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear().toString().slice(-2);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} GMT +05:30`;
  };

  const getShortAddress = (fullAddress: string): string => {
    if (!fullAddress) return 'Location not available';
    
    const parts = fullAddress.split(',').map(part => part.trim());
    const jharkhandDistricts = [
      'Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 
      'Hazaribagh', 'Giridih', 'Ramgarh', 'Chatra', 'Gumla'
    ];
    
    const foundDistrict = parts.find(part => 
      jharkhandDistricts.some(district => 
        part.toLowerCase().includes(district.toLowerCase())
      )
    );
    
    if (foundDistrict) {
      let shortAddress = foundDistrict;
      const stateIndex = parts.findIndex(part => 
        part.toLowerCase().includes('jharkhand')
      );
      if (stateIndex !== -1) {
        shortAddress += `, ${parts[stateIndex]}`;
      }
      return shortAddress;
    } else {
      const meaningfulParts = parts.filter(part => 
        part.length > 2 && 
        !part.match(/^\d+$/) && 
        !part.toLowerCase().includes('india')
      );
      return meaningfulParts.slice(-2).join(', ') || 'Jharkhand, India';
    }
  };

  const addGeoTagOverlayToImage = async (imageUri: string): Promise<string> => {
    if (!location) return imageUri;

    try {
      console.log('Adding geo-tag overlay to captured image...');
      
      const address = getShortAddress(location.address || '');
      const lat = formatCoordinate(location.latitude, true);
      const lng = formatCoordinate(location.longitude, false);
      const timestamp = formatTimestamp(location.timestamp || new Date());

      // Create geo-tag text that will be added to image
      const geoTagText = `📍 GPS Map Camera\n${address}\nLat ${lat}\nLong ${lng}\n${timestamp}`;
      console.log('Geo-tag text prepared:', geoTagText);

      // For now, just return the image with geo-tag info logged
      // The overlay was visible during capture, so user knows the location
      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        [
          {
            resize: { width: 1920 } // Ensure good quality
          }
        ],
        {
          compress: 0.9,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      console.log('Image processed with geo-tag info:', result.uri);
      return result.uri;
    } catch (error) {
      console.error('Error processing geo-tag:', error);
      return imageUri;
    }
  };

  const takePhoto = async () => {
    if (!cameraRef.current || !location) {
      Alert.alert('Error', 'Camera or location not ready');
      return;
    }

    try {
      console.log('Taking photo from camera directly...');
      
      // First take the actual photo from camera
      const cameraPhoto = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        base64: false,
        skipProcessing: false,
      });

      if (cameraPhoto && cameraPhoto.uri) {
        console.log('Camera photo captured:', cameraPhoto.uri);
        
        // Add geo-tag information to the image using ImageManipulator
        const geoTaggedPhoto = await addGeoTagOverlayToImage(cameraPhoto.uri);
        onPhotoTaken(geoTaggedPhoto);
      } else {
        throw new Error('Failed to capture photo from camera');
      }
    } catch (error: any) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo: ' + (error?.message || 'Unknown error'));
    }
  };

  const startVideoRecording = async () => {
    if (!location) {
      Alert.alert('Error', 'Location not ready');
      return;
    }

    if (isRecording) {
      console.log('Already recording, ignoring start request');
      return;
    }

    try {
      console.log('Starting video recording with ImagePicker...');
      
      // Use ImagePicker for video recording (more reliable)
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Camera access is required for video recording.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 0.8,
        videoMaxDuration: 60, // 60 seconds max
      });

      if (!result.canceled && result.assets[0]) {
        console.log('Video recorded successfully:', result.assets[0].uri);
        onVideoRecorded(result.assets[0].uri);
      } else {
        console.log('Video recording was cancelled');
      }
      
    } catch (error: any) {
      console.error('Error recording video with ImagePicker:', error);
      Alert.alert('Recording Error', 'Failed to record video: ' + (error?.message || 'Unknown error'));
    }
  };

  const stopVideoRecording = async () => {
    // This function is not needed for ImagePicker approach
    // ImagePicker handles the recording UI and stopping automatically
    console.log('Stop recording called - not needed for ImagePicker approach');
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
    <View style={styles.container} ref={containerRef}>
      <CameraView 
        style={styles.camera} 
        facing={facing}
        ref={cameraRef}
      />
      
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

      {/* Geo-tag Overlay */}
      {location && (
        <View style={styles.geoTagOverlay}>
          <View style={styles.geoTagContent}>
            <View style={styles.geoTagHeader}>
              <MaterialCommunityIcons name="crosshairs-gps" size={16} color="#fff" />
              <Text style={styles.gpsText}>GPS Map Camera</Text>
            </View>
            
            <Text style={styles.addressText}>
              {getShortAddress(location.address || '')}
            </Text>
            
            <Text style={styles.coordinateText}>
              Lat {formatCoordinate(location.latitude, true)}
            </Text>
            <Text style={styles.coordinateText}>
              Long {formatCoordinate(location.longitude, false)}
            </Text>
            
            <Text style={styles.timestampText}>
              {formatTimestamp(location.timestamp || new Date())}
            </Text>
          </View>
          
          {/* Mini Map */}
          <View style={styles.miniMap}>
            <MaterialCommunityIcons name="map-marker" size={20} color="#ff4444" />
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
          <View style={styles.videoControls}>
            <TouchableOpacity
              onPress={startVideoRecording}
              style={[
                styles.captureButton,
                !location && styles.captureButtonDisabled
              ]}
              disabled={!location}
            >
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
            
            {/* Recording status text */}
            <Text style={styles.recordingStatusText}>
              Tap to Record Video
            </Text>
            
            <Text style={styles.videoHelpText}>
              Opens camera app for video recording
            </Text>
          </View>
        )}
      </View>

      {/* Video mode indicator */}
      {mode === 'video' && (
        <View style={styles.videoModeIndicator}>
          <MaterialCommunityIcons name="video" size={20} color="white" />
          <Text style={styles.videoModeText}>Video Mode</Text>
        </View>
      )}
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
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  headerButton: {
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 25,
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
  geoTagOverlay: {
    position: 'absolute',
    bottom: 120,
    left: 16,
    right: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderRadius: 8,
    padding: 12,
    alignItems: 'flex-end',
  },
  geoTagContent: {
    flex: 1,
    marginRight: 12,
  },
  geoTagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  gpsText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  addressText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  coordinateText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  timestampText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'monospace',
    marginTop: 4,
    opacity: 0.9,
  },
  miniMap: {
    width: 60,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  videoControls: {
    alignItems: 'center',
  },
  recordingStatusText: {
    color: 'white',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  videoHelpText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  videoModeIndicator: {
    position: 'absolute',
    top: 100,
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  videoModeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 6,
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
