import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  Image,
  ActivityIndicator,
  TextInput,
  Animated,
} from 'react-native';
import MapView, { Marker, Callout, Region, PROVIDER_GOOGLE, Heatmap } from 'react-native-maps';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFirestoreReports } from '../../hooks/useFirestoreReports';
import { Report } from '../../services/firestoreReportService';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { theme } from '../../design/theme';
import { MapUtilsService, ClusterMarker, DuplicateGroup } from '../../services/mapUtilsService';
import { LinearGradient } from 'expo-linear-gradient';

const { height } = Dimensions.get('window');

interface LiveReportsMapProps {
  onReportPress?: (report: Report) => void;
  showFilters?: boolean;
  initialRegion?: Region;
  showUserLocation?: boolean;
  enableClustering?: boolean;
  enableHeatmap?: boolean;
  enableDuplicateDetection?: boolean;
}

/**
 * Live Reports Map Component
 * Displays all reports from Firestore in real-time on an interactive map
 */
export const LiveReportsMap: React.FC<LiveReportsMapProps> = ({
  onReportPress,
  showFilters = true,
  initialRegion,
  showUserLocation = true,
  enableClustering = true,
  enableHeatmap = false,
  enableDuplicateDetection = true
}) => {
  const mapRef = useRef<MapView>(null);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<ClusterMarker | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showClusterModal, setShowClusterModal] = useState(false);
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);
  const [mapRegion, setMapRegion] = useState<Region>(
    initialRegion || {
      latitude: 23.3441, // Jharkhand coordinates
      longitude: 85.3096,
      latitudeDelta: 2.0,
      longitudeDelta: 2.0,
    }
  );
  const [currentZoom, setCurrentZoom] = useState<number>(10);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'severity' | 'distance'>('newest');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSearch, setShowSearch] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);
  const [animatedValue] = useState(new Animated.Value(0));
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);

  // Get reports with real-time updates
  const { reports: rawReports, loading, error, refresh } = useFirestoreReports({
    limit: 200, // Get more reports for better clustering
  });

  // Process and filter reports
  const processedReports = useMemo(() => {
    let filtered = [...rawReports];

    // Apply category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(report => report.category === selectedCategory);
    }

    // Apply severity filter
    if (selectedSeverity !== 'all') {
      filtered = filtered.filter(report => report.severity === selectedSeverity);
    }

    // Apply date range filter
    if (selectedDateRange !== 'all') {
      const now = new Date();
      const filterDate = new Date();
      
      switch (selectedDateRange) {
        case 'today':
          filterDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          filterDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          filterDate.setMonth(now.getMonth() - 1);
          break;
      }
      
      filtered = filtered.filter(report => report.createdAt >= filterDate);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      filtered = MapUtilsService.searchReports(filtered, searchQuery);
    }

    // Sort reports
    const userCoords = userLocation ? {
      latitude: userLocation.coords.latitude,
      longitude: userLocation.coords.longitude
    } : undefined;
    
    return MapUtilsService.sortReports(filtered, sortBy, userCoords);
  }, [rawReports, selectedCategory, selectedSeverity, selectedDateRange, searchQuery, sortBy, userLocation]);

  // Generate clusters
  const clusterMarkers = useMemo(() => {
    if (!enableClustering) {
      return processedReports.map(report => ({
        id: report.id!,
        coordinate: {
          latitude: report.location.latitude,
          longitude: report.location.longitude
        },
        reports: [report],
        count: 1,
        type: 'single' as const,
        severity: report.severity,
        category: report.category
      }));
    }
    
    return MapUtilsService.clusterMarkers(processedReports, currentZoom);
  }, [processedReports, enableClustering, currentZoom]);

  // Generate heatmap data
  const heatmapData = useMemo(() => {
    return MapUtilsService.generateHeatmapData(processedReports);
  }, [processedReports]);

  // Detect duplicates
  useEffect(() => {
    if (enableDuplicateDetection) {
      const duplicates = MapUtilsService.detectDuplicates(processedReports);
      setDuplicateGroups(duplicates);
    }
  }, [processedReports, enableDuplicateDetection]);

  /**
   * Get user's current location
   */
  const getCurrentLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to show your location on the map.');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 1000,
      });

      setUserLocation(location);
      
      // Center map on user location
      const newRegion = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      
      mapRef.current?.animateToRegion(newRegion, 1000);
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Location Error', 'Could not get your current location.');
    }
  }, []);

  /**
   * Get marker color based on severity
   */
  const getMarkerColor = (severity: string): string => {
    switch (severity) {
      case 'critical': return '#8B0000'; // Dark red
      case 'high': return '#DC3545';     // Red
      case 'medium': return '#FF9933';   // Orange
      case 'low': return '#28A745';      // Green
      default: return '#6C757D';         // Gray
    }
  };

  /**
   * Get marker icon based on category
   */
  const getMarkerIcon = (category: string): string => {
    switch (category) {
      case 'streetlight': return 'lightbulb';
      case 'pothole': return 'road-variant';
      case 'garbage': return 'delete';
      case 'water': return 'water';
      case 'electricity': return 'flash';
      default: return 'alert-circle';
    }
  };

  /**
   * Handle report press from modal
   */
  const handleReportPress = useCallback(() => {
    if (selectedReport && onReportPress) {
      onReportPress(selectedReport);
      setShowReportModal(false);
    }
  }, [selectedReport, onReportPress]);

  /**
   * Fit map to show all reports
   */
  const fitToReports = useCallback(() => {
    if (processedReports.length === 0) return;

    const coordinates = processedReports.map(report => ({
      latitude: report.location.latitude,
      longitude: report.location.longitude,
    }));

    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
      animated: true,
    });
  }, [processedReports]);

  /**
   * Format date for display
   */
  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  /**
   * Filter options
   */
  const categories = ['all', 'streetlight', 'pothole', 'garbage', 'water', 'electricity', 'drainage', 'construction'];
  const severities = ['all', 'low', 'medium', 'high', 'critical'];
  const dateRanges = [
    { value: 'all', label: 'All Time' },
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' }
  ];
  const sortOptions = [
    { value: 'newest', label: 'Newest First' },
    { value: 'oldest', label: 'Oldest First' },
    { value: 'severity', label: 'By Severity' },
    { value: 'distance', label: 'By Distance' }
  ];

  // Get user location on mount
  useEffect(() => {
    if (showUserLocation) {
      getCurrentLocation();
    }
  }, [getCurrentLocation, showUserLocation]);

  // Handle map region change for zoom level
  const handleRegionChange = useCallback((region: Region) => {
    const zoom = Math.round(Math.log(360 / region.longitudeDelta) / Math.LN2);
    setCurrentZoom(Math.max(1, Math.min(20, zoom)));
    setMapRegion(region);
  }, []);

  // Handle marker press
  const handleClusterPress = useCallback((cluster: ClusterMarker) => {
    if (cluster.type === 'single') {
      setSelectedReport(cluster.reports[0]);
      setShowReportModal(true);
    } else {
      setSelectedCluster(cluster);
      setShowClusterModal(true);
    }
  }, []);

  // Calculate distance to user location
  const getDistanceToUser = useCallback((report: Report): string | null => {
    if (!userLocation) return null;
    
    const distance = MapUtilsService.calculateDistance(
      userLocation.coords.latitude,
      userLocation.coords.longitude,
      report.location.latitude,
      report.location.longitude
    );
    
    return MapUtilsService.formatDistance(distance);
  }, [userLocation]);

  // Toggle filters panel
  const toggleFiltersPanel = useCallback(() => {
    setShowFiltersPanel(!showFiltersPanel);
    Animated.timing(animatedValue, {
      toValue: showFiltersPanel ? 0 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [showFiltersPanel, animatedValue]);

  /**
   * Render search bar
   */
  const renderSearchBar = () => {
    if (!showSearch) return null;

    return (
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <MaterialCommunityIcons name="magnify" size={20} color={theme.colors.text.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search reports, locations, categories..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={theme.colors.text.tertiary}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons name="close" size={20} color={theme.colors.text.secondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  /**
   * Render quick filter chips
   */
  const renderQuickFilters = () => {
    if (!showFilters) return null;

    return (
      <View style={styles.quickFiltersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.slice(0, 6).map(category => (
            <TouchableOpacity
              key={category}
              style={[
                styles.quickFilterChip,
                selectedCategory === category && styles.quickFilterChipActive
              ]}
              onPress={() => setSelectedCategory(category)}
            >
              <MaterialCommunityIcons
                name={category === 'all' ? 'map-marker' : getMarkerIcon(category) as any}
                size={16}
                color={selectedCategory === category ? theme.colors.text.inverse : theme.colors.text.secondary}
              />
              <Text style={[
                styles.quickFilterText,
                selectedCategory === category && styles.quickFilterTextActive
              ]}>
                {category === 'all' ? 'All' : category.charAt(0).toUpperCase() + category.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  /**
   * Render advanced filters panel
   */
  const renderFiltersPanel = () => {
    const panelHeight = animatedValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 280],
    });

    return (
      <Animated.View style={[styles.filtersPanel, { height: panelHeight }]}>
        <ScrollView style={styles.filtersPanelContent}>
          {/* Severity Filter */}
          <View style={styles.filterSection}>
            <Text style={styles.filterSectionTitle}>Severity</Text>
            <View style={styles.filterOptionsRow}>
              {severities.map(severity => (
                <TouchableOpacity
                  key={severity}
                  style={[
                    styles.filterOption,
                    selectedSeverity === severity && styles.filterOptionActive
                  ]}
                  onPress={() => setSelectedSeverity(severity)}
                >
                  <Text style={[
                    styles.filterOptionText,
                    selectedSeverity === severity && styles.filterOptionTextActive
                  ]}>
                    {severity === 'all' ? 'All' : severity.charAt(0).toUpperCase() + severity.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Date Range Filter */}
          <View style={styles.filterSection}>
            <Text style={styles.filterSectionTitle}>Date Range</Text>
            <View style={styles.filterOptionsRow}>
              {dateRanges.map(range => (
                <TouchableOpacity
                  key={range.value}
                  style={[
                    styles.filterOption,
                    selectedDateRange === range.value && styles.filterOptionActive
                  ]}
                  onPress={() => setSelectedDateRange(range.value)}
                >
                  <Text style={[
                    styles.filterOptionText,
                    selectedDateRange === range.value && styles.filterOptionTextActive
                  ]}>
                    {range.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Sort Options */}
          <View style={styles.filterSection}>
            <Text style={styles.filterSectionTitle}>Sort By</Text>
            <View style={styles.filterOptionsRow}>
              {sortOptions.map(option => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.filterOption,
                    sortBy === option.value && styles.filterOptionActive
                  ]}
                  onPress={() => setSortBy(option.value as any)}
                >
                  <Text style={[
                    styles.filterOptionText,
                    sortBy === option.value && styles.filterOptionTextActive
                  ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>
      </Animated.View>
    );
  };

  /**
   * Render enhanced map controls
   */
  const renderMapControls = () => (
    <View style={styles.mapControls}>
      {/* Search Toggle */}
      <TouchableOpacity 
        style={[styles.controlButton, showSearch && styles.controlButtonActive]} 
        onPress={() => setShowSearch(!showSearch)}
      >
        <MaterialCommunityIcons 
          name="magnify" 
          size={24} 
          color={showSearch ? theme.colors.text.inverse : theme.colors.primary.green} 
        />
      </TouchableOpacity>

      {/* Filters Toggle */}
      <TouchableOpacity 
        style={[styles.controlButton, showFiltersPanel && styles.controlButtonActive]} 
        onPress={toggleFiltersPanel}
      >
        <MaterialCommunityIcons 
          name="filter-variant" 
          size={24} 
          color={showFiltersPanel ? theme.colors.text.inverse : theme.colors.primary.green} 
        />
      </TouchableOpacity>

      {/* Heatmap Toggle */}
      {enableHeatmap && (
        <TouchableOpacity 
          style={[styles.controlButton, showHeatmap && styles.controlButtonActive]} 
          onPress={() => setShowHeatmap(!showHeatmap)}
        >
          <MaterialCommunityIcons 
            name="fire" 
            size={24} 
            color={showHeatmap ? theme.colors.text.inverse : theme.colors.primary.green} 
          />
        </TouchableOpacity>
      )}
      
      {/* Location */}
      <TouchableOpacity style={styles.controlButton} onPress={getCurrentLocation}>
        <MaterialCommunityIcons name="crosshairs-gps" size={24} color={theme.colors.primary.green} />
      </TouchableOpacity>
      
      {/* Fit to Reports */}
      <TouchableOpacity style={styles.controlButton} onPress={fitToReports}>
        <MaterialCommunityIcons name="fit-to-page-outline" size={24} color={theme.colors.primary.green} />
      </TouchableOpacity>
      
      {/* Refresh */}
      <TouchableOpacity style={styles.controlButton} onPress={refresh}>
        <MaterialCommunityIcons name="refresh" size={24} color={theme.colors.primary.green} />
      </TouchableOpacity>
    </View>
  );

  /**
   * Render report modal
   */
  const renderReportModal = () => {
    if (!selectedReport) return null;

    const mainImage = selectedReport.images.find(img => img.isMain) || selectedReport.images[0];

    return (
      <Modal
        visible={showReportModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowReportModal(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalBackground}
            onPress={() => setShowReportModal(false)}
          />
          
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {selectedReport.title}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowReportModal(false)}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Image */}
              {mainImage && mainImage.base64 && (
                <Image
                  source={{ 
                    uri: mainImage.base64.startsWith('data:') 
                      ? mainImage.base64 
                      : `data:image/jpeg;base64,${mainImage.base64}`
                  }}
                  style={styles.modalImage}
                  resizeMode="cover"
                />
              )}

              {/* Status and Severity */}
              <View style={styles.badgeContainer}>
                <View style={[styles.categoryBadge, { backgroundColor: theme.colors.primary.blue }]}>
                  <MaterialCommunityIcons
                    name={getMarkerIcon(selectedReport.category) as any}
                    size={16}
                    color={theme.colors.text.inverse}
                  />
                  <Text style={styles.badgeText}>{selectedReport.category.toUpperCase()}</Text>
                </View>
                
                <View style={[styles.severityBadge, { backgroundColor: getMarkerColor(selectedReport.severity) }]}>
                  <Text style={styles.badgeText}>{selectedReport.severity.toUpperCase()}</Text>
                </View>
              </View>

              {/* Description */}
              <Text style={styles.description}>{selectedReport.description}</Text>

              {/* Department */}
              {selectedReport.department && (
                <View style={styles.departmentContainer}>
                  <MaterialCommunityIcons name="office-building" size={20} color={theme.colors.text.secondary} />
                  <Text style={styles.departmentText}>
                    Department: {selectedReport.department}
                  </Text>
                </View>
              )}

              {/* District */}
              {selectedReport.district && (
                <View style={styles.districtContainer}>
                  <MaterialCommunityIcons name="map-outline" size={20} color={theme.colors.text.secondary} />
                  <Text style={styles.districtText}>
                    District: {selectedReport.district}
                  </Text>
                </View>
              )}

              {/* Location */}
              <View style={styles.locationContainer}>
                <MaterialCommunityIcons name="map-marker" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.locationText}>
                  {selectedReport.location.address || 
                   `${selectedReport.location.latitude.toFixed(4)}, ${selectedReport.location.longitude.toFixed(4)}`}
                </Text>
              </View>

              {/* Status */}
              {selectedReport.status && (
                <View style={styles.statusContainer}>
                  <MaterialCommunityIcons name="flag" size={20} color={theme.colors.text.secondary} />
                  <Text style={styles.statusText}>
                    Status: {selectedReport.status.charAt(0).toUpperCase() + selectedReport.status.slice(1).replace('_', ' ')}
                  </Text>
                </View>
              )}

              {/* Date */}
              <View style={styles.dateContainer}>
                <MaterialCommunityIcons name="clock" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.dateText}>
                  Reported {formatDate(selectedReport.createdAt)}
                </Text>
              </View>

              {/* User */}
              <View style={styles.userContainer}>
                <MaterialCommunityIcons name="account" size={20} color={theme.colors.text.secondary} />
                <Text style={styles.userText}>
                  {selectedReport.userEmail || 'Anonymous'}
                </Text>
              </View>
            </ScrollView>

            {/* Actions */}
            <View style={styles.modalActions}>
              {onReportPress && (
                <Button
                  title="View Details"
                  onPress={handleReportPress}
                  style={styles.detailsButton}
                />
              )}
              <Button
                title="Close"
                onPress={() => setShowReportModal(false)}
                variant="outline"
                style={styles.closeModalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  /**
   * Render cluster modal
   */
  const renderClusterModal = () => {
    if (!selectedCluster) return null;

    return (
      <Modal
        visible={showClusterModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowClusterModal(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalBackground}
            onPress={() => setShowClusterModal(false)}
          />
          
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {selectedCluster.count} Reports in this Area
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowClusterModal(false)}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.colors.text.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {selectedCluster.reports.map((report, index) => (
                <Card key={report.id} style={styles.clusterReportCard}>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedReport(report);
                      setShowClusterModal(false);
                      setShowReportModal(true);
                    }}
                  >
                    <View style={styles.clusterReportHeader}>
                      <View style={styles.clusterReportInfo}>
                        <Text style={styles.clusterReportTitle} numberOfLines={2}>
                          {report.title}
                        </Text>
                        <Text style={styles.clusterReportSubtitle}>
                          {report.category} • {report.severity}
                        </Text>
                        <Text style={styles.clusterReportDate}>
                          {formatDate(report.createdAt)}
                        </Text>
                        {userLocation && (
                          <Text style={styles.clusterReportDistance}>
                            {getDistanceToUser(report)} away
                          </Text>
                        )}
                      </View>
                      <View style={[styles.clusterReportMarker, { backgroundColor: getMarkerColor(report.severity) }]}>
                        <MaterialCommunityIcons
                          name={getMarkerIcon(report.category) as any}
                          size={16}
                          color={theme.colors.text.inverse}
                        />
                      </View>
                    </View>
                  </TouchableOpacity>
                </Card>
              ))}
            </ScrollView>

            <View style={styles.modalActions}>
              <Button
                title="Close"
                onPress={() => setShowClusterModal(false)}
                variant="outline"
                style={styles.closeModalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={theme.colors.semantic.error} />
        <Text style={styles.errorTitle}>Error Loading Reports</Text>
        <Text style={styles.errorSubtitle}>{error}</Text>
        <Button title="Retry" onPress={refresh} style={styles.retryButton} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Quick Filters */}
      {renderQuickFilters()}

      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={mapRegion}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        moveOnMarkerPress={false}
        pitchEnabled={true}
        rotateEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        onRegionChangeComplete={handleRegionChange}
      >
        {/* User Location Marker */}
        {userLocation && (
          <Marker
            coordinate={{
              latitude: userLocation.coords.latitude,
              longitude: userLocation.coords.longitude,
            }}
            title="Your Location"
          >
            <View style={styles.userMarkerContainer}>
              <View style={styles.userMarkerOuter}>
                <View style={styles.userMarkerInner}>
                  <MaterialCommunityIcons
                    name="account"
                    size={16}
                    color={theme.colors.text.inverse}
                  />
                </View>
              </View>
              <View style={styles.userMarkerPulse} />
            </View>
          </Marker>
        )}

        {/* Heatmap */}
        {showHeatmap && enableHeatmap && (
          <Heatmap
            points={heatmapData}
            opacity={0.7}
            radius={50}
            maxIntensity={100}
            gradientSmoothing={10}
            heatmapMode="POINTS_DENSITY"
          />
        )}

        {/* Cluster Markers */}
        {!showHeatmap && clusterMarkers.map((cluster) => (
          <Marker
            key={cluster.id}
            coordinate={cluster.coordinate}
            onPress={() => handleClusterPress(cluster)}
          >
            {cluster.type === 'cluster' ? (
              <View style={styles.clusterMarkerContainer}>
                <LinearGradient
                  colors={[
                    getMarkerColor(cluster.severity),
                    getMarkerColor(cluster.severity) + '80'
                  ]}
                  style={styles.clusterMarker}
                >
                  <Text style={styles.clusterCount}>{cluster.count}</Text>
                </LinearGradient>
                <View style={[styles.clusterShadow, { backgroundColor: getMarkerColor(cluster.severity) }]} />
              </View>
            ) : (
              <View style={styles.markerContainer}>
                <Animated.View style={[
                  styles.customMarker, 
                  { backgroundColor: getMarkerColor(cluster.severity) },
                  styles.animatedMarker
                ]}>
                  <MaterialCommunityIcons
                    name={getMarkerIcon(cluster.category) as any}
                    size={18}
                    color={theme.colors.text.inverse}
                  />
                  {/* Distance indicator */}
                  {userLocation && (
                    <View style={styles.distanceIndicator}>
                      <Text style={styles.distanceText}>
                        {getDistanceToUser(cluster.reports[0])}
                      </Text>
                    </View>
                  )}
                </Animated.View>
                <View style={[styles.markerShadow, { backgroundColor: getMarkerColor(cluster.severity) }]} />
              </View>
            )}
            
            <Callout tooltip>
              <View style={styles.calloutContainer}>
                {cluster.type === 'cluster' ? (
                  <>
                    <Text style={styles.calloutTitle}>
                      {cluster.count} Reports
                    </Text>
                    <Text style={styles.calloutSubtitle}>
                      {cluster.category} • {cluster.severity}
                    </Text>
                    <Text style={styles.calloutDate}>
                      Tap to view all
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.calloutTitle} numberOfLines={1}>
                      {cluster.reports[0].title}
                    </Text>
                    <Text style={styles.calloutSubtitle}>
                      {cluster.category} • {cluster.severity}
                    </Text>
                    <Text style={styles.calloutDate}>
                      {formatDate(cluster.reports[0].createdAt)}
                    </Text>
                    {userLocation && (
                      <Text style={styles.calloutDistance}>
                        {getDistanceToUser(cluster.reports[0])} away
                      </Text>
                    )}
                  </>
                )}
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Map Controls */}
      {renderMapControls()}

      {/* Loading Indicator */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary.green} />
          <Text style={styles.loadingText}>Loading reports...</Text>
        </View>
      )}

      {/* Search Bar */}
      {renderSearchBar()}

      {/* Quick Filters */}
      {renderQuickFilters()}

      {/* Advanced Filters Panel */}
      {renderFiltersPanel()}

      {/* Reports Count */}
      <View style={styles.reportsCount}>
        <Text style={styles.reportsCountText}>
          {processedReports.length} report{processedReports.length !== 1 ? 's' : ''} shown
        </Text>
        {duplicateGroups.length > 0 && (
          <Text style={styles.duplicatesCountText}>
            {duplicateGroups.length} duplicate group{duplicateGroups.length !== 1 ? 's' : ''} detected
          </Text>
        )}
      </View>

      {/* Report Modal */}
      {renderReportModal()}

      {/* Cluster Modal */}
      {renderClusterModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.secondary,
  },
  filtersContainer: {
    backgroundColor: theme.colors.background.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  filterButtonText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  filterButtonTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  map: {
    flex: 1,
  },
  mapControls: {
    position: 'absolute',
    top: theme.spacing.xl,
    right: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  controlButton: {
    width: 48,
    height: 48,
    backgroundColor: theme.colors.background.primary,
    borderRadius: theme.borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.md,
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  customMarker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  markerShadow: {
    position: 'absolute',
    top: 30,
    width: 18,
    height: 6,
    borderRadius: 9,
    opacity: 0.3,
    transform: [{ scaleX: 1.5 }],
  },
  userMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMarkerOuter: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userMarkerInner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.colors.primary.blue,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  userMarkerPulse: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  calloutContainer: {
    backgroundColor: theme.colors.background.primary,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    minWidth: 150,
    maxWidth: 200,
    ...theme.shadows.md,
  },
  calloutTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  calloutSubtitle: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xs,
  },
  calloutDate: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
  },
  loadingContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -50 }, { translateY: -50 }],
    alignItems: 'center',
    backgroundColor: theme.colors.background.primary,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.lg,
  },
  loadingText: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.sm,
  },
  reportsCount: {
    position: 'absolute',
    bottom: theme.spacing.md,
    left: theme.spacing.md,
    backgroundColor: theme.colors.background.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    ...theme.shadows.md,
  },
  reportsCountText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    fontWeight: '500',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalBackground: {
    flex: 1,
  },
  modalContent: {
    backgroundColor: theme.colors.background.primary,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: height * 0.8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  modalTitle: {
    flex: 1,
    fontSize: theme.typography.fontSize.lg,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginRight: theme.spacing.md,
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  modalBody: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  modalImage: {
    width: '100%',
    height: 200,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
  },
  badgeContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.sm,
  },
  severityBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  badgeText: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.xs,
    fontWeight: '600',
    marginLeft: theme.spacing.xs,
  },
  description: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  departmentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  departmentText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  districtContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  districtText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  locationText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  statusText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  dateText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  userText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    padding: theme.spacing.lg,
    paddingTop: 0,
    gap: theme.spacing.md,
  },
  detailsButton: {
    flex: 1,
  },
  closeModalButton: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  errorTitle: {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: '600',
    color: theme.colors.semantic.error,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  errorSubtitle: {
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  retryButton: {
    marginTop: theme.spacing.md,
  },
  // Search styles
  searchContainer: {
    backgroundColor: theme.colors.background.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.typography.fontSize.base,
    color: theme.colors.text.primary,
    marginLeft: theme.spacing.sm,
  },
  // Quick filters styles
  quickFiltersContainer: {
    backgroundColor: theme.colors.background.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  quickFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  quickFilterChipActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  quickFilterText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginLeft: theme.spacing.xs,
  },
  quickFilterTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  // Advanced filters panel styles
  filtersPanel: {
    backgroundColor: theme.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
    overflow: 'hidden',
  },
  filtersPanelContent: {
    padding: theme.spacing.md,
  },
  filterSection: {
    marginBottom: theme.spacing.lg,
  },
  filterSectionTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.sm,
  },
  filterOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  filterOption: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.background.secondary,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.light,
  },
  filterOptionActive: {
    backgroundColor: theme.colors.primary.green,
    borderColor: theme.colors.primary.green,
  },
  filterOptionText: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  },
  filterOptionTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: '600',
  },
  // Enhanced control button styles
  controlButtonActive: {
    backgroundColor: theme.colors.primary.green,
  },
  // Cluster marker styles
  clusterMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterMarker: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  clusterCount: {
    color: theme.colors.text.inverse,
    fontSize: theme.typography.fontSize.base,
    fontWeight: 'bold',
  },
  clusterShadow: {
    position: 'absolute',
    top: 38,
    width: 24,
    height: 8,
    borderRadius: 12,
    opacity: 0.3,
    transform: [{ scaleX: 1.8 }],
  },
  // Animated marker styles
  animatedMarker: {
    transform: [{ scale: 1.1 }],
  },
  distanceIndicator: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: theme.colors.primary.blue,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
    minWidth: 20,
  },
  distanceText: {
    color: theme.colors.text.inverse,
    fontSize: 8,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  // Callout styles
  calloutDistance: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.primary.blue,
    fontWeight: '500',
  },
  // Reports count styles
  duplicatesCountText: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.semantic.warning,
    marginTop: 2,
  },
  // Cluster modal styles
  clusterReportCard: {
    marginBottom: theme.spacing.sm,
  },
  clusterReportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
  },
  clusterReportInfo: {
    flex: 1,
  },
  clusterReportTitle: {
    fontSize: theme.typography.fontSize.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.xs,
  },
  clusterReportSubtitle: {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xs,
  },
  clusterReportDate: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.text.tertiary,
  },
  clusterReportDistance: {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.primary.blue,
    fontWeight: '500',
    marginTop: 2,
  },
  clusterReportMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: theme.spacing.md,
  },
});

export default LiveReportsMap;
