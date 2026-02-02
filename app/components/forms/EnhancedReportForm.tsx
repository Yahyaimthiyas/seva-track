import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, Dimensions, Animated, TextInput, TouchableOpacity, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { VideoView, useVideoPlayer } from 'expo-video';
import { LocationService } from '../../services/locationService';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { auth } from '../../config/firebase';
import { FirestoreReportService, CreateReportData } from '../../services/firestoreReportService';
import { ImageToBase64Service } from '../../services/imageToBase64Service';
import ScreenWrapper from '../../screenwrapper';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

import { VoiceInput } from '../ui/VoiceInput';
import { theme } from '../../design/theme';
import { t } from '../../services/multilingual';
// Removed unused imports
import { GeoFencingService, DuplicateCheckResult } from '../../services/geoFencingService';
import { DuplicateCheckModal } from '../features/DuplicateCheckModal';
import { GeoTagService } from '../../services/geoTagService';
import { GeoTagOverlay } from '../ui/GeoTagOverlay';
import { GeoTagCameraWithOverlay } from '../camera/GeoTagCameraWithOverlay';

const { width } = Dimensions.get('window');

interface FormData {
  images: string[];
  videos: string[];
  description: string;
  category: string;
  location: { latitude: number; longitude: number } | null;
  locationName: string | null;
  severity: 'low' | 'medium' | 'high' | 'critical' | null;
  title: string;
  department: string;
  district: string;
  metadata?: Record<string, any>;
}

interface EnhancedReportFormProps {
  initialData?: Partial<FormData>;
}

// Top 4 most common categories for auto-detection
const CATEGORIES = [
  { key: 'pothole', label: t('category.pothole'), icon: 'road-variant', color: '#FF6B35' },
  { key: 'waste', label: t('category.waste'), icon: 'trash-can-outline', color: '#4ECDC4' },
  { key: 'streetlight', label: t('category.streetlight'), icon: 'lightbulb-on-outline', color: '#45B7D1' },
  { key: 'water', label: t('category.water'), icon: 'water-pump', color: '#96CEB4' },
];

// Jharkhand Districts (from your backend)
const JHARKHAND_DISTRICTS = [
  "Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum",
  "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti",
  "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi",
  "Sahebganj", "Saraikela Kharsawan", "Simdega", "West Singhbhum"
];

// Government Departments
const DEPARTMENTS = [
  { key: 'pwd', label: 'Public Works Department (PWD)', categories: ['pothole', 'construction', 'drainage'] },
  { key: 'municipal', label: 'Municipal Corporation', categories: ['waste', 'streetlight', 'water'] },
  { key: 'electricity', label: 'Jharkhand State Electricity Board', categories: ['streetlight'] },
  { key: 'water', label: 'Water Resources Department', categories: ['water', 'drainage'] },
  { key: 'transport', label: 'Transport Department', categories: ['traffic', 'pothole'] },
  { key: 'urban', label: 'Urban Development Department', categories: ['graffiti', 'waste'] },
  { key: 'rural', label: 'Rural Development Department', categories: ['water', 'construction'] },
  { key: 'health', label: 'Health Department', categories: ['waste'] },
];

export const EnhancedReportForm: React.FC<EnhancedReportFormProps> = ({
  initialData = {},
}) => {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    images: [],
    videos: [],
    description: '',
    category: 'pothole',
    location: null,
    locationName: null,
    severity: null,
    title: '',
    department: '',
    district: '',
    metadata: {},
    ...initialData,
  });

  const [loading, setLoading] = useState({
    image: false,
    video: false,
    location: false,
    aiAnalysis: false,
    submit: false,
    compression: false,
  });

  const [uploadProgress, setUploadProgress] = useState<{ progress: number; step: string }>({ progress: 0, step: '' });

  const [progress, setProgress] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [duplicateCheck, setDuplicateCheck] = useState<DuplicateCheckResult | null>(null);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const progressAnim = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    // For now, assume online. In production, you'd use NetInfo
    setIsOnline(true);
  }, []);

  useEffect(() => {
    // Animate progress bar
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  const updateProgress = useCallback(() => {
    // Define required fields for progress calculation
    const requiredFields = [
      { field: 'media', check: () => formData.images.length > 0 || formData.videos.length > 0 },
      { field: 'description', check: () => formData.description.trim().length > 0 },
      { field: 'category', check: () => formData.category !== '' },
      { field: 'department', check: () => formData.department !== '' },
      { field: 'location', check: () => formData.location !== null },
    ];

    // Count filled required fields
    const filledFields = requiredFields.filter(field => field.check()).length;
    const totalRequiredFields = requiredFields.length;
    
    // Calculate progress as exact percentage, capped at 100%
    const progressPercent = Math.floor((filledFields / totalRequiredFields) * 100);
    const cappedProgress = Math.min(progressPercent, 100);
    
    console.log(`Progress calculation: ${filledFields}/${totalRequiredFields} = ${progressPercent}% (capped: ${cappedProgress}%)`);
    setProgress(cappedProgress);
  }, [formData]);

  useEffect(() => {
    updateProgress();
  }, [updateProgress]);

  // Department should NOT be auto-selected based on category
  // User must choose from the existing department list manually
  // This effect is disabled as per requirements
  /*
  useEffect(() => {
    if (!formData.category) {
      console.log('No category selected yet, skipping department auto-selection');
      return;
    }

    console.log('Auto-selecting department for category:', formData.category);
    
    const relevantDepartments = DEPARTMENTS.filter(dept => 
      dept.categories.includes(formData.category)
    );
    
    console.log('Relevant departments found:', relevantDepartments);
    
    if (relevantDepartments.length === 1) {
      const selectedDept = relevantDepartments[0];
      console.log('Auto-selecting department:', selectedDept.label);
      setFormData(prev => ({ ...prev, department: selectedDept.key }));
      Alert.alert('Department Auto-Selected', `Selected: ${selectedDept.label} based on ${formData.category} category`);
    } else if (relevantDepartments.length > 1) {
      console.log('Multiple departments found, user needs to choose');
      // Don't clear the department if multiple options exist
    } else {
      console.log('No relevant departments found for category:', formData.category);
      setFormData(prev => ({ ...prev, department: '' }));
    }
  }, [formData.category]);
  */

  // Auto-detect district from location using your specific endpoint
  const classifyDistrict = useCallback(async (address: string) => {
    // First try local detection to avoid network issues
    const tryLocalDetection = (addressText: string): string | null => {
      const addressLower = addressText.toLowerCase();
      let detectedDistrict = null;

      // Try exact match first
      detectedDistrict = JHARKHAND_DISTRICTS.find(district => 
        addressLower.includes(district.toLowerCase())
      );

      // If no exact match, try partial matches
      if (!detectedDistrict) {
        for (const district of JHARKHAND_DISTRICTS) {
          const districtWords = district.toLowerCase().split(' ');
          if (districtWords.some(word => addressLower.includes(word) && word.length > 3)) {
            detectedDistrict = district;
            break;
          }
        }
      }

      return detectedDistrict;
    };

    try {
      console.log('Attempting to classify district for address:', address);

      // Try local detection first
      const localDistrict = tryLocalDetection(address);
      if (localDistrict) {
        console.log('District detected locally:', localDistrict);
        setFormData(prev => ({ ...prev, district: localDistrict }));
        return;
      }

      // If local detection fails, try API with improved error handling
      try {
        console.log('Local detection failed, trying API...');
        
        // Create a promise that rejects after timeout
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout')), 15000); // Reduced to 15 seconds
        });

        // Create the fetch promise
        const fetchPromise = fetch(`https://imageclassifier-wk4u.onrender.com/classify-district?address=${encodeURIComponent(address)}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
        });

        // Race between fetch and timeout
        const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('District classification response:', data);
        
        if (data.district && data.district !== 'Not in Jharkhand' && data.district !== 'Jharkhand (District Unknown)') {
          setFormData(prev => ({ ...prev, district: data.district }));
          console.log('District detected via API:', data.district);
          return;
        } else if (data.district === 'Jharkhand (District Unknown)') {
          console.log('Location is in Jharkhand but district unknown');
          // Don't throw error, just continue to manual selection
        } else {
          console.log('Location not in Jharkhand according to API');
          // Don't show alert, just let user select manually
        }
      } catch (apiError: any) {
        console.log('API classification failed:', apiError.message);
        // Don't throw error, continue to manual selection
      }

      // If we reach here, neither local nor API detection worked
      console.log('District classification failed, user will select manually');
      
    } catch (error: any) {
      console.error('District classification error:', error);
      // Silently fail and let user select manually
    }
  }, []);

  // Auto-classify district when location is obtained
  useEffect(() => {
    if (formData.locationName) {
      console.log('Location name available, starting district classification:', formData.locationName);
      classifyDistrict(formData.locationName);
    } else {
      console.log('No location name available yet for district classification');
    }
  }, [formData.locationName, classifyDistrict]);

  const takePhotoWithCamera = async () => {
    try {
      // Step 1: Check location restriction for Jharkhand
      const isLocationAllowed = await checkLocationRestriction();
      if (!isLocationAllowed) {
        return; // User is not in Jharkhand, exit
      }

      // Step 2: Open custom geo-tag camera
      setCameraMode('photo');
      setShowCamera(true);
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert(t('message.error'), 'Failed to access camera');
    }
  };

  const recordVideoWithCamera = async () => {
    try {
      // Step 1: Check location restriction for Jharkhand
      const isLocationAllowed = await checkLocationRestriction();
      if (!isLocationAllowed) {
        return; // User is not in Jharkhand, exit
      }

      // Step 2: Open custom geo-tag camera for video
      setCameraMode('video');
      setShowCamera(true);
    } catch (error) {
      console.error('Video camera error:', error);
      Alert.alert(t('message.error'), 'Failed to access video camera');
    }
  };

  // Handle photo taken from custom camera
  const handlePhotoTaken = async (photoUri: string) => {
    setShowCamera(false);
    await processSelectedImage(photoUri);
  };

  // Handle video recorded from custom camera
  const handleVideoRecorded = async (videoUri: string) => {
    setShowCamera(false);
    await processSelectedVideo(videoUri);
  };

  // Handle camera close
  const handleCameraClose = () => {
    setShowCamera(false);
  };

  // TEMPORARY: Photo picker for testing (will be removed later)
  const pickPhotoFromGallery = async () => {
    try {
      setLoading(prev => ({ ...prev, image: true }));

      // Step 1: Check location restriction for Jharkhand
      const isLocationAllowed = await checkLocationRestriction();
      if (!isLocationAllowed) {
        return; // User is not in Jharkhand, exit
      }

      // Step 2: Get location for form data if not already available
      if (!formData.location) {
        await getLocation();
      }

      // Step 3: Request gallery permission
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t('message.permissionDenied'), 'Gallery access is required.');
        return;
      }

      // Step 4: Launch gallery picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [ImagePicker.MediaType.Images],
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets[0]) {
        await processSelectedImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Gallery picker error:', error);
      Alert.alert(t('message.error'), 'Failed to access gallery');
    } finally {
      setLoading(prev => ({ ...prev, image: false }));
    }
  };

  // TEMPORARY: Video picker for testing (will be removed later)
  const pickVideoFromGallery = async () => {
    try {
      setLoading(prev => ({ ...prev, video: true }));

      // Step 1: Check location restriction for Jharkhand
      const isLocationAllowed = await checkLocationRestriction();
      if (!isLocationAllowed) {
        return; // User is not in Jharkhand, exit
      }

      // Step 2: Get location for form data if not already available
      if (!formData.location) {
        await getLocation();
      }

      // Step 3: Request gallery permission
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t('message.permissionDenied'), 'Gallery access is required.');
        return;
      }

      // Step 4: Launch gallery picker for videos
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [ImagePicker.MediaType.Videos],
        quality: 0.8,
        allowsEditing: true,
      });

      if (!result.canceled && result.assets[0]) {
        await processSelectedVideo(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Video gallery picker error:', error);
      Alert.alert(t('message.error'), 'Failed to access video gallery');
    } finally {
      setLoading(prev => ({ ...prev, video: false }));
    }
  };

  // Modular function to process any selected image (camera or gallery)
  const processSelectedImage = async (imageUri: string) => {
    try {
      setLoading(prev => ({ ...prev, compression: true }));
      
      console.log('Processing selected image:', imageUri);
      
      // Validate image before adding
      const validation = await ImageToBase64Service.validateImage(imageUri);
      if (!validation.isValid) {
        Alert.alert('Invalid Image', validation.error || 'Please select a valid image');
        return;
      }

      // Auto-fetch location if not available (for gallery images)
      console.log('Auto-fetching location after photo upload...');
      if (!formData.location) {
        await getLocation();
      }

      // Add image URI to form data (geo-tag is already embedded for camera images)
      setFormData(prev => ({ 
        ...prev, 
        images: [...prev.images, imageUri]
      }));

      console.log('Image added to form data, starting analysis...');

      // Auto-analyze and detect category
      if (isOnline) {
        await analyzeImageAndDetectCategory(imageUri);
      } else {
        Alert.alert('Offline', 'Image added. Connect to internet for auto-analysis.');
      }
    } catch (compressionError) {
      console.error('Image processing error:', compressionError);
      Alert.alert(t('message.error'), 'Failed to process image');
    } finally {
      setLoading(prev => ({ ...prev, compression: false }));
    }
  };

  // Modular function to process any selected video (camera or gallery)
  const processSelectedVideo = async (videoUri: string) => {
    try {
      setLoading(prev => ({ ...prev, compression: true }));
      
      console.log('Processing selected video:', videoUri);
      
      // Auto-fetch location if not available (for gallery videos)
      console.log('Auto-fetching location after video upload...');
      if (!formData.location) {
        await getLocation();
      }

      // Add video URI to form data (geo-tag overlay is visible during recording)
      setFormData(prev => ({ 
        ...prev, 
        videos: [...prev.videos, videoUri]
      }));

      console.log('Video added to form data');
      Alert.alert('Video Added', 'Video has been recorded with geo-tag overlay!');
      
    } catch (error) {
      console.error('Video processing error:', error);
      Alert.alert(t('message.error'), 'Failed to process video');
    } finally {
      setLoading(prev => ({ ...prev, compression: false }));
    }
  };

  const getLocation = async () => {
    try {
      setLoading(prev => ({ ...prev, location: true }));

      // Check if location services are enabled
      const isEnabled = await LocationService.isLocationEnabled();
      if (!isEnabled) {
        Alert.alert('Location Services Disabled', 'Please enable location services in your device settings.');
        return;
      }

      // Request permission
      const permission = await LocationService.requestLocationPermission();
      if (!permission.granted) {
        const message = !permission.canAskAgain 
          ? 'Location permission permanently denied. Please enable it in device settings.'
          : 'Location access is required to submit reports.';
        Alert.alert('Permission Required', message);
        return;
      }

      // Get current location with enhanced error handling
      const locationData = await LocationService.getCurrentLocation({
        accuracy: Location.Accuracy.Balanced,
        timeout: 15000
      });

      if (!locationData) {
        Alert.alert('Location Error', 'Unable to get your current location. Please try again or enter location manually.');
        return;
      }

      setFormData(prev => ({ 
        ...prev, 
        location: { 
          latitude: locationData.latitude, 
          longitude: locationData.longitude 
        },
        locationName: locationData.address || `${locationData.latitude.toFixed(4)}, ${locationData.longitude.toFixed(4)}`
      }));
    } catch (error: any) {
      console.error('Location error:', error);
      const errorMessage = error.message || 'Failed to get location. Please try again.';
      Alert.alert('Location Error', errorMessage);
    } finally {
      setLoading(prev => ({ ...prev, location: false }));
    }
  };

  const analyzeImageAndDetectCategory = async (imageUri: string) => {
    if (!isOnline) {
      Alert.alert('Offline', 'AI analysis requires internet connection');
      return;
    }

    try {
      setLoading(prev => ({ ...prev, aiAnalysis: true }));

      console.log('Starting image analysis for category detection...');
      console.log('Image URI:', imageUri);

      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        name: 'image.jpg',
        type: 'image/jpeg',
      } as any);

      console.log('FormData created, making API call...');

      // Use your specific endpoint for auto description and category detection
      const response = await fetch('https://imageclassifier-wk4u.onrender.com/analyze', {
        method: 'POST',
        body: formData,
        headers: {
          // Don't set Content-Type for FormData, let the browser set it with boundary
          'Accept': 'application/json',
        },
      });

      console.log('API Response status:', response.status);
      console.log('API Response headers:', response.headers);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const analysisResult = await response.json();
      console.log('Image analysis result:', analysisResult);

      if (analysisResult) {
        console.log('Processing analysis result:', {
          issue_type: analysisResult.issue_type,
          category: analysisResult.category,
          description: analysisResult.description,
          severity: analysisResult.severity,
          department: analysisResult.department
        });

        // Auto-detect category from top 4 categories
        const detectedCategory = mapToTopCategories(analysisResult.issue_type || analysisResult.category);
        console.log('Mapped category:', detectedCategory);
        
        // Get department directly from backend response
        const detectedDepartment = analysisResult.department;
        console.log('Department from backend:', detectedDepartment);
        
        if (detectedCategory) {
          console.log('Setting category and department in form data:', detectedCategory, detectedDepartment);
          console.log('Current form data before update:', formData);
          
          setFormData(prev => {
            const newData = {
              ...prev,
              category: detectedCategory,
              description: prev.description || analysisResult.description || '',
              severity: mapSeverity(analysisResult.severity) || 'medium',
              department: detectedDepartment || prev.department
            };
            console.log('New form data to set:', newData);
            return newData;
          });

          const categoryLabel = CATEGORIES.find(c => c.key === detectedCategory)?.label;
          const alertMessage = detectedDepartment 
            ? `Detected: ${categoryLabel} and Department: ${detectedDepartment}` 
            : `Detected: ${categoryLabel}`;
          Alert.alert('Analysis Complete', alertMessage);
          
          // Force a re-render to ensure UI updates
          setTimeout(() => {
            console.log('Form data after update should be checked in next render');
          }, 100);
        } else {
          console.log('No category mapped, using description only');
          // If no category detected, still use the description and department
          setFormData(prev => ({
            ...prev,
            description: prev.description || analysisResult.description || '',
            severity: mapSeverity(analysisResult.severity) || 'medium',
            department: detectedDepartment || prev.department
          }));
          
          const alertMessage = detectedDepartment 
            ? `Description generated and Department detected: ${detectedDepartment}` 
            : 'Description generated. Please select category manually.';
          Alert.alert('Analysis Complete', alertMessage);
        }
      } else {
        console.log('No analysis result received');
        throw new Error('No analysis result received');
      }

    } catch (error) {
      console.error('AI analysis error:', error);
      Alert.alert('Analysis Failed', 'Failed to analyze image. Please select category and add description manually.');
    } finally {
      setLoading(prev => ({ ...prev, aiAnalysis: false }));
    }
  };

  const mapToTopCategories = (detectedCategory: string): string | null => {
    if (!detectedCategory) return null;
    
    const category = detectedCategory.toLowerCase();
    
    // Map various detected categories to our top 4
    if (category.includes('pothole') || category.includes('road') || category.includes('crack')) {
      return 'pothole';
    } else if (category.includes('garbage') || category.includes('waste') || category.includes('trash') || category.includes('litter')) {
      return 'waste';
    } else if (category.includes('light') || category.includes('lamp') || category.includes('street') || category.includes('electricity')) {
      return 'streetlight';
    } else if (category.includes('water') || category.includes('pipe') || category.includes('leak') || category.includes('drainage')) {
      return 'water';
    }
    
    return 'pothole'; // Default fallback
  };

  const mapSeverity = (severity: string): 'low' | 'medium' | 'high' | 'critical' | null => {
    if (!severity) return null;
    
    const sev = severity.toLowerCase();
    if (sev.includes('low') || sev.includes('minor')) return 'low';
    if (sev.includes('medium') || sev.includes('moderate')) return 'medium';
    if (sev.includes('high') || sev.includes('major')) return 'high';
    if (sev.includes('critical') || sev.includes('severe') || sev.includes('emergency')) return 'critical';
    
    return 'medium'; // Default fallback
  };

  // Location restriction: Check if user is within Jharkhand
  const checkLocationRestriction = async (): Promise<boolean> => {
    try {
      console.log('Checking location restriction for Jharkhand...');
      
      // Get current location
      const locationData = await LocationService.getCurrentLocation({
        accuracy: Location.Accuracy.Balanced,
        timeout: 15000
      });

      if (!locationData) {
        Alert.alert('Location Error', 'Unable to get your current location. Please try again.');
        return false;
      }

      console.log('Current location:', locationData);

      // Check if location is within Jharkhand using address
      if (locationData.address) {
        const address = locationData.address.toLowerCase();
        const isInJharkhand = address.includes('jharkhand') || 
                             address.includes('ranchi') || 
                             address.includes('jamshedpur') || 
                             address.includes('dhanbad') ||
                             JHARKHAND_DISTRICTS.some(district => 
                               address.includes(district.toLowerCase())
                             );

        if (!isInJharkhand) {
          Alert.alert(
            'Location Restricted', 
            'Should be from Jharkhand to use this',
            [{ text: 'OK' }]
          );
          return false;
        }
      } else {
        // Fallback: Use coordinate-based check for Jharkhand boundaries
        // Jharkhand approximate boundaries: 21.5°N to 25.3°N, 83.3°E to 87.9°E
        const { latitude, longitude } = locationData;
        const isWithinBounds = 
          latitude >= 21.5 && latitude <= 25.3 &&
          longitude >= 83.3 && longitude <= 87.9;

        if (!isWithinBounds) {
          Alert.alert(
            'Location Restricted', 
            'Should be from Jharkhand to use this',
            [{ text: 'OK' }]
          );
          return false;
        }
      }

      console.log('Location check passed - user is within Jharkhand');
      return true;
    } catch (error) {
      console.error('Location restriction check failed:', error);
      Alert.alert(
        'Location Error', 
        'Unable to verify your location. Please ensure you are in Jharkhand and try again.'
      );
      return false;
    }
  };

  const getSeverityColor = (level: string): string => {
    switch (level) {
      case 'critical': return '#8B0000';
      case 'high': return '#DC3545';
      case 'medium': return '#FF9933';
      case 'low': return '#28A745';
      default: return '#6C757D';
    }
  };

  const getSeverityIcon = (level: string): string => {
    switch (level) {
      case 'critical': return 'alert-octagon';
      case 'high': return 'alert';
      case 'medium': return 'alert-circle';
      case 'low': return 'information';
      default: return 'help-circle';
    }
  };

  const getSeverityDescription = (level: string): string => {
    switch (level) {
      case 'critical': return 'Immediate danger';
      case 'high': return 'Urgent attention';
      case 'medium': return 'Moderate issue';
      case 'low': return 'Minor problem';
      default: return '';
    }
  };

  const checkForDuplicatesAndSubmit = async () => {
    if (formData.images.length === 0 && formData.videos.length === 0) {
      Alert.alert('Missing Media', 'Please provide at least one photo or video');
      return;
    }
    
    if (!formData.location) {
      Alert.alert('Missing Location', 'Please provide location information');
      return;
    }

    try {
      setLoading(prev => ({ ...prev, submit: true }));

      // Check for duplicates first
      const reportData = {
        location: formData.location,
        category: formData.category,
        description: formData.description,
        createdAt: new Date(),
        status: 'Submitted'
      };

      const duplicateResult = await GeoFencingService.checkForDuplicates(reportData);
      
      if (duplicateResult.isDuplicate) {
        setDuplicateCheck(duplicateResult);
        setShowDuplicateModal(true);
        setLoading(prev => ({ ...prev, submit: false }));
        return;
      }

      // Validate service area
      const isInServiceArea = await GeoFencingService.validateServiceArea(formData.location);
      if (!isInServiceArea) {
        Alert.alert(
          'Service Area',
          'This location is outside our current service area. Your report will be queued for future coverage.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Submit Anyway', onPress: () => submitReport() }
          ]
        );
        setLoading(prev => ({ ...prev, submit: false }));
        return;
      }

      await submitReport();
    } catch (error: any) {
      console.error('Duplicate check error:', error);
      // Continue with submission if duplicate check fails
      await submitReport();
    }
  };

  const submitReport = async () => {
    try {
      setLoading(prev => ({ ...prev, submit: true }));
      setUploadProgress({ progress: 0, step: 'Preparing...' });

      if (!auth.currentUser) {
        Alert.alert('Authentication Required', 'Please sign in to submit reports.');
        return;
      }

      const reportData: CreateReportData = {
        description: formData.description,
        category: formData.category,
        severity: formData.severity!,
        location: {
          latitude: formData.location!.latitude,
          longitude: formData.location!.longitude,
          address: formData.locationName || undefined
        },
        department: formData.department,
        district: formData.district,
        imageUris: formData.images,
        videoUris: formData.videos,
        tags: [formData.category],
        metadata: {
          submittedFrom: 'mobile_app',
          version: '1.0.0'
        }
      };

      const reportId = await FirestoreReportService.createReport(
        reportData,
        (step, progress) => {
          setUploadProgress({
            progress,
            step
          });
        }
      );

      Alert.alert('Success', 'Report submitted successfully!', [
        { text: 'OK', onPress: () => router.replace('/my-reports' as any) }
      ]);

    } catch (error: any) {
      console.error('Submit error:', error);
      Alert.alert('Submit Failed', error.message || 'Failed to submit report. Please try again.');
    } finally {
      setLoading(prev => ({ ...prev, submit: false }));
      setUploadProgress({ progress: 0, step: '' });
    }
  };

  const renderProgressBar = () => (
    <View style={styles.progressContainer}>
      <Text style={styles.progressLabel}>Form Completion</Text>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
      <Text style={styles.progressText}>{progress}%</Text>
    </View>
  );

  const renderNetworkStatus = () => (
    <View style={[styles.networkStatus, { backgroundColor: isOnline ? theme.colors.semantic.success : theme.colors.semantic.warning }]}>
      <MaterialCommunityIcons
        name={isOnline ? 'wifi' : 'wifi-off'}
        size={16}
        color={theme.colors.text.inverse}
      />
      <Text style={styles.networkText}>
        {isOnline ? 'Online' : 'Offline - Reports will be queued'}
      </Text>
    </View>
  );

  return (
    <ScreenWrapper>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {renderNetworkStatus()}
      {renderProgressBar()}

      {/* Media Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>📸 Add Photo or Video</Text>
        <Text style={styles.sectionSubtitle}>
          {formData.location ? 'Location ready - choose media source' : 'Location will be fetched automatically when capturing'}
        </Text>
        
        {/* Photo Source Options */}
        <View style={styles.mediaSection}>
          <Text style={styles.mediaSectionTitle}>📸 Photo Options</Text>
          <View style={styles.photoSourceContainer}>
            <Button
              title="Take Photo"
              onPress={takePhotoWithCamera}
              loading={loading.image}
              icon="camera"
              style={styles.photoSourceButton}
            />
            
            {/* TEMPORARY: Gallery picker for testing */}
            <Button
              title="Gallery"
              onPress={pickPhotoFromGallery}
              loading={loading.image}
              icon="image"
              variant="outline"
              style={styles.photoSourceButton}
            />
          </View>
        </View>
        
        {/* Video Source Options */}
        <View style={styles.mediaSection}>
          <Text style={styles.mediaSectionTitle}>🎥 Video Options</Text>
          <View style={styles.photoSourceContainer}>
            <Button
              title="Record Video"
              onPress={recordVideoWithCamera}
              loading={loading.video}
              icon="video"
              style={styles.photoSourceButton}
            />
            
            {/* TEMPORARY: Video gallery picker for testing */}
            <Button
              title="Video Gallery"
              onPress={pickVideoFromGallery}
              loading={loading.video}
              icon="video-outline"
              variant="outline"
              style={styles.photoSourceButton}
            />
          </View>
        </View>
        
        <Text style={styles.testingNote}>
          📝 Gallery options are for testing only - will be removed later
        </Text>
        
        <Text style={styles.geoTagInfo}>
          🌍 Geo-tag overlay will appear in camera viewfinder with real-time location data
        </Text>
        
        {/* TEMPORARY: Debug button for testing API */}
        {formData.images.length > 0 && (
          <Button
            title="🔧 Test API Analysis"
            onPress={() => analyzeImageAndDetectCategory(formData.images[0])}
            loading={loading.aiAnalysis}
            variant="outline"
            style={styles.debugButton}
          />
        )}
        
        {/* Uploaded Media Display */}
        {formData.images.length > 0 && (
          <View style={styles.uploadedMediaContainer}>
            <Text style={styles.uploadedMediaTitle}>📸 Captured Photo with Geo-tag</Text>
            <View style={styles.mediaDisplayWrapper}>
              <Image
                source={{ uri: formData.images[0] }}
                style={styles.uploadedMediaPreview}
                resizeMode="cover"
              />
              
              <TouchableOpacity
                style={styles.removeMediaButton}
                onPress={() => {
                  setFormData(prev => ({
                    ...prev,
                    images: []
                  }));
                }}
              >
                <MaterialCommunityIcons name="close-circle" size={28} color="#ff4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
        
        {/* Uploaded Video Display */}
        {formData.videos.length > 0 && (
          <View style={styles.uploadedMediaContainer}>
            <Text style={styles.uploadedMediaTitle}>🎥 Recorded Video with Geo-tag</Text>
            <View style={styles.mediaDisplayWrapper}>
              <VideoView
                style={styles.uploadedMediaPreview}
                player={useVideoPlayer(formData.videos[0], player => {
                  player.loop = false;
                  player.muted = false;
                })}
                allowsFullscreen
                allowsPictureInPicture
              />
              
              <TouchableOpacity
                style={styles.removeMediaButton}
                onPress={() => {
                  setFormData(prev => ({
                    ...prev,
                    videos: []
                  }));
                }}
              >
                <MaterialCommunityIcons name="close-circle" size={28} color="#ff4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Card>

      {/* Location Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>📍 {t('report.location')}</Text>
        <Button
          title={t('report.getLocation')}
          onPress={getLocation}
          loading={loading.location}
          icon="map-marker"
          fullWidth
        />
        {formData.locationName && (
          <View style={styles.locationDisplay}>
            <MaterialCommunityIcons name="map-marker" size={20} color={theme.colors.primary.green} />
            <Text style={styles.locationText}>{formData.locationName}</Text>
          </View>
        )}
      </Card>

      {/* Category Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>🏷️ {t('report.category')}</Text>
        <View style={styles.categoryContainer}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.key}
              style={[
                styles.categoryItem,
                formData.category === cat.key && styles.categoryItemSelected,
                formData.category === cat.key && { borderColor: cat.color }
              ]}
              onPress={() => setFormData(prev => ({ ...prev, category: cat.key }))}
            >
              <View style={[
                styles.categoryIconContainer,
                formData.category === cat.key && { backgroundColor: cat.color }
              ]}>
                <MaterialCommunityIcons
                  name={cat.icon as any}
                  size={24}
                  color={formData.category === cat.key ? '#fff' : cat.color}
                />
              </View>
              <View style={styles.categoryTextContainer}>
                <Text style={[
                  styles.categoryLabel,
                  formData.category === cat.key && styles.categoryLabelSelected
                ]}>
                  {cat.label}
                </Text>
                {formData.category === cat.key && (
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={20}
                    color={cat.color}
                    style={styles.checkIcon}
                  />
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      {/* Department Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>🏛️ Department</Text>
        {formData.department ? (
          <View style={styles.detectedInfo}>
            <MaterialCommunityIcons
              name="office-building-cog"
              size={24}
              color={theme.colors.primary.blue}
            />
            <View style={styles.detectedContent}>
              <Text style={styles.detectedLabel}>Detected from backend analysis</Text>
              <Text style={styles.detectedValue}>
                {formData.department}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.changeButton}
              onPress={() => setFormData(prev => ({ ...prev, department: '' }))}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={16}
                color={theme.colors.primary.blue}
              />
              <Text style={styles.changeButtonText}>Change</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.pendingDetection}>
            <MaterialCommunityIcons
              name="office-building-outline"
              size={24}
              color={theme.colors.text.tertiary}
            />
            <View style={styles.detectedContent}>
              <Text style={styles.pendingText}>
                Department will be detected from photo analysis
              </Text>
              <Text style={styles.sectionSubtitle}>
                Or select manually from the list below
              </Text>
              <View style={styles.categoryContainer}>
                {DEPARTMENTS.map((dept) => (
                  <TouchableOpacity
                    key={dept.key}
                    style={[
                      styles.categoryItem,
                      formData.department === dept.key && styles.categoryItemSelected,
                      formData.department === dept.key && { borderColor: theme.colors.primary.blue }
                    ]}
                    onPress={() => setFormData(prev => ({ ...prev, department: dept.key }))}
                  >
                    <View style={[
                      styles.categoryIconContainer,
                      formData.department === dept.key && { backgroundColor: theme.colors.primary.blue }
                    ]}>
                      <MaterialCommunityIcons
                        name="office-building"
                        size={24}
                        color={formData.department === dept.key ? '#fff' : theme.colors.primary.blue}
                      />
                    </View>
                    <View style={styles.categoryTextContainer}>
                      <Text style={[
                        styles.categoryLabel,
                        formData.department === dept.key && styles.categoryLabelSelected
                      ]}>
                        {dept.label}
                      </Text>
                      {formData.department === dept.key && (
                        <MaterialCommunityIcons
                          name="check-circle"
                          size={20}
                          color={theme.colors.primary.blue}
                          style={styles.checkIcon}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}
      </Card>

      {/* District Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>📍 District</Text>
        {formData.district ? (
          <View style={styles.detectedInfo}>
            <MaterialCommunityIcons
              name="map-marker-check"
              size={24}
              color={theme.colors.primary.green}
            />
            <View style={styles.detectedContent}>
              <Text style={styles.detectedLabel}>Auto-detected from location</Text>
              <Text style={styles.detectedValue}>{formData.district}</Text>
            </View>
            <TouchableOpacity
              style={styles.changeButton}
              onPress={() => setFormData(prev => ({ ...prev, district: '' }))}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={16}
                color={theme.colors.primary.blue}
              />
              <Text style={styles.changeButtonText}>Change</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.pendingDetection}>
            <MaterialCommunityIcons
              name="map-marker-question"
              size={24}
              color={theme.colors.text.tertiary}
            />
            <View style={styles.detectedContent}>
              <Text style={styles.pendingText}>
                District will be auto-detected from your location
              </Text>
              {formData.locationName && (
                <Text style={styles.debugText}>
                  Location: {formData.locationName}
                </Text>
              )}
            </View>
          </View>
        )}
      </Card>


      {/* Description Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>📝 {t('report.description')}</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Describe the issue in detail..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={formData.description}
          onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
        
        {/* Voice Input Component */}
        <View style={styles.voiceInputContainer}>
          <Text style={styles.voiceInputLabel}>Or use voice input:</Text>
          <VoiceInput
            onTextReceived={(text) => {
              setFormData(prev => ({ 
                ...prev, 
                description: prev.description ? `${prev.description} ${text}` : text 
              }));
            }}
            placeholder="Tap to record voice description"
            disabled={loading.image || loading.location || loading.aiAnalysis || loading.submit}
          />
        </View>
      </Card>

      {/* Severity Section */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>⚠️ Severity Level</Text>
        <Text style={styles.sectionSubtitle}>
          {formData.severity ? `Selected: ${formData.severity.toUpperCase()}` : 'How urgent is this issue?'}
        </Text>
        <View style={styles.severityList}>
          {(['low', 'medium', 'high', 'critical'] as const).map((level) => (
            <TouchableOpacity
              key={level}
              style={[
                styles.severityItem,
                formData.severity === level && styles.severityItemSelected,
                { borderLeftColor: getSeverityColor(level) }
              ]}
              onPress={() => setFormData(prev => ({ ...prev, severity: level }))}
            >
              <View style={[
                styles.severityIconSmall,
                { backgroundColor: formData.severity === level ? getSeverityColor(level) : 'transparent' }
              ]}>
                <MaterialCommunityIcons
                  name={getSeverityIcon(level) as any}
                  size={16}
                  color={formData.severity === level ? '#fff' : getSeverityColor(level)}
                />
              </View>
              <View style={styles.severityContent}>
                <Text style={[
                  styles.severityLabelSmall,
                  formData.severity === level && { color: getSeverityColor(level), fontWeight: '600' }
                ]}>
                  {level.charAt(0).toUpperCase() + level.slice(1)}
                </Text>
                <Text style={styles.severityDescriptionSmall}>
                  {getSeverityDescription(level)}
                </Text>
              </View>
              {formData.severity === level && (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={16}
                  color={getSeverityColor(level)}
                />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </Card>


      {/* Submit Button */}
      <View style={styles.submitContainer}>
        <Button
          title={loading.submit ? t('report.submitting') : t('report.submit')}
          onPress={checkForDuplicatesAndSubmit}
          loading={loading.submit}
          disabled={progress < 100}
          icon="send"
          size="lg"
          fullWidth
        />
      </View>
      </ScrollView>

      {/* Duplicate Check Modal */}
      {duplicateCheck && (
        <DuplicateCheckModal
          visible={showDuplicateModal}
          duplicateResult={duplicateCheck}
          onContinueAnyway={submitReport}
          onCancel={() => {
            setShowDuplicateModal(false);
            setDuplicateCheck(null);
            setLoading(prev => ({ ...prev, submit: false }));
          }}
          onMergeWithExisting={(reportId) => {
            // Handle merge logic here
            Alert.alert('Merge Successful', 'Your information has been added to the existing report.');
            setShowDuplicateModal(false);
            setDuplicateCheck(null);
            router.replace('/my-reports');
          }}
        />
      )}
      
      {/* Custom Geo-Tag Camera */}
      {showCamera && (
        <View style={styles.cameraModal}>
          <GeoTagCameraWithOverlay
            mode={cameraMode}
            onPhotoTaken={handlePhotoTaken}
            onVideoRecorded={handleVideoRecorded}
            onClose={handleCameraClose}
          />
        </View>
      )}
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  networkStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  networkText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500' as const,
    marginLeft: theme.spacing.xs,
  },
  progressContainer: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
  },
  progressLabel: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500' as const,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xs,
  },
  progressTrack: {
    height: 8,
    backgroundColor: theme.colors.neutral[200],
    borderRadius: theme.borderRadius.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.primary.green,
  },
  progressText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    textAlign: 'right',
    marginTop: theme.spacing.xs,
  },
  section: {
    margin: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600' as const,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.md,
  },
  imagePreviewContainer: {
    marginTop: theme.spacing.md,
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.sm,
  },
  analyzeButton: {
    width: '60%',
  },
  locationDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.md,
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
  },
  locationText: {
    flex: 1,
    marginLeft: theme.spacing.sm,
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  categoryButton: {
    width: (width - theme.spacing.md * 4) / 2,
    marginBottom: theme.spacing.sm,
  },
  textInput: {
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    minHeight: 100,
  },
  severityContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  severityButton: {
    flex: 1,
    marginHorizontal: theme.spacing.xs,
  },
  submitContainer: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  voiceInputContainer: {
    marginTop: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.neutral[200],
  },
  voiceInputLabel: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  categoryContainer: {
    gap: theme.spacing.sm,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  categoryItemSelected: {
    backgroundColor: theme.colors.background.primary,
    borderWidth: 2,
  },
  categoryIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background.secondary,
    marginRight: theme.spacing.md,
  },
  categoryTextContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryLabel: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '500' as const,
    color: theme.colors.text.primary,
  },
  categoryLabelSelected: {
    fontWeight: '600' as const,
    color: theme.colors.text.primary,
  },
  checkIcon: {
    marginLeft: theme.spacing.sm,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: theme.spacing.sm,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: 'white',
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  sectionSubtitle: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.md,
    fontStyle: 'italic',
  },
  districtGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  districtButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    marginBottom: theme.spacing.sm,
    minWidth: (width - theme.spacing.md * 4) / 3,
  },
  districtButtonSelected: {
    backgroundColor: theme.colors.primary.green + '20',
    borderColor: theme.colors.primary.green,
  },
  districtButtonText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginRight: theme.spacing.xs,
  },
  districtButtonTextSelected: {
    color: theme.colors.primary.green,
    fontWeight: '600',
  },
  severityList: {
    flexDirection: 'column',
    gap: theme.spacing.xs,
  },
  severityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.border.light,
    marginBottom: theme.spacing.xs,
  },
  severityItemSelected: {
    backgroundColor: theme.colors.background.primary,
    ...theme.shadows.sm,
  },
  severityIconSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  severityContent: {
    flex: 1,
  },
  severityLabelSmall: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '500',
    color: theme.colors.text.primary,
    marginBottom: 2,
  },
  severityDescriptionSmall: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
  },
  detectedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  detectedContent: {
    flex: 1,
    marginLeft: theme.spacing.sm,
  },
  detectedLabel: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.secondary,
    marginBottom: 2,
  },
  detectedValue: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.primary.blue,
  },
  changeButtonText: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.primary.blue,
    marginLeft: 4,
    fontWeight: '500',
  },
  pendingDetection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background.tertiary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
    borderStyle: 'dashed',
  },
  pendingText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    fontStyle: 'italic',
  },
  debugText: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
    marginTop: 4,
    fontFamily: 'monospace',
  },
  photoSourceContainer: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  photoSourceButton: {
    flex: 1,
  },
  testingNote: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  debugButton: {
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.background.tertiary,
    borderColor: theme.colors.primary.orange,
  },
  uploadedMediaContainer: {
    marginTop: theme.spacing.md,
    alignItems: 'center',
  },
  uploadedMediaTitle: {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  mediaDisplayWrapper: {
    position: 'relative',
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  uploadedMediaPreview: {
    width: 200,
    height: 200,
    borderRadius: theme.borderRadius.lg,
  },
  removeMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 14,
    padding: 2,
  },
  mediaSection: {
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  mediaSectionTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  videoGeoTagOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
  },
  geoTagInfo: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.primary.green,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    backgroundColor: theme.colors.background.tertiary,
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  cameraModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
});

export default EnhancedReportForm;
