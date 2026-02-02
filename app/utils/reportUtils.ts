// Utility functions for report handling

export const STATUS_TYPES = {
  SUBMITTED: 'Submitted',
  IN_PROGRESS: 'In Progress', 
  UNDER_REVIEW: 'Under Review',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected'
};

export const STATUS_COLORS = {
  [STATUS_TYPES.SUBMITTED]: '#FF9933',
  [STATUS_TYPES.IN_PROGRESS]: '#007BFF', 
  [STATUS_TYPES.UNDER_REVIEW]: '#FFC107',
  [STATUS_TYPES.RESOLVED]: '#28A745',
  [STATUS_TYPES.REJECTED]: '#DC3545'
};

export const CATEGORY_ICONS = {
  pothole: 'road-variant',
  waste: 'trash-can-outline',
  streetlight: 'lightbulb-on-outline',
  water: 'water-pump',
  graffiti: 'spray',
  drainage: 'pipe-leak',
  traffic: 'traffic-light',
  // Additional mappings for variations
  'water leak': 'water-pump-off',
  'street light': 'lightbulb-on-outline',
  'garbage': 'trash-can-outline',
  'road': 'road-variant',
  'light': 'lightbulb-on-outline',
  'bin': 'trash-can-outline',
  'pipe': 'pipe-leak',
};

export const CATEGORY_COLORS = {
  pothole: '#FF6B35',
  waste: '#4ECDC4', 
  streetlight: '#45B7D1',
  water: '#96CEB4',
  graffiti: '#FFEAA7',
  drainage: '#DDA0DD',
  traffic: '#FFB347',
};

/**
 * Get the appropriate icon for a report based on its category or title
 */
export function getReportIcon(report: any): string {
  // First try to match by category
  if (report.category && CATEGORY_ICONS[report.category as keyof typeof CATEGORY_ICONS]) {
    return CATEGORY_ICONS[report.category as keyof typeof CATEGORY_ICONS];
  }

  // If no direct category match, try to infer from title
  const title = report.title?.toLowerCase() || '';
  
  if (title.includes('pothole') || title.includes('road') || title.includes('street damage')) {
    return CATEGORY_ICONS.pothole;
  }
  if (title.includes('waste') || title.includes('garbage') || title.includes('bin') || title.includes('trash')) {
    return CATEGORY_ICONS.waste;
  }
  if (title.includes('light') || title.includes('lamp') || title.includes('streetlight')) {
    return CATEGORY_ICONS.streetlight;
  }
  if (title.includes('water') || title.includes('leak') || title.includes('pipe')) {
    return CATEGORY_ICONS.water;
  }
  if (title.includes('graffiti') || title.includes('vandal')) {
    return CATEGORY_ICONS.graffiti;
  }
  if (title.includes('drain') || title.includes('sewer')) {
    return CATEGORY_ICONS.drainage;
  }
  if (title.includes('traffic') || title.includes('signal')) {
    return CATEGORY_ICONS.traffic;
  }

  // Fallback to existing icon if available, or default
  return report.icon || 'alert-circle-outline';
}

/**
 * Get the appropriate color for a report based on its category
 */
export function getReportColor(report: any): string {
  // First try to match by category
  if (report.category && CATEGORY_COLORS[report.category as keyof typeof CATEGORY_COLORS]) {
    return CATEGORY_COLORS[report.category as keyof typeof CATEGORY_COLORS];
  }

  // Fallback to existing color or default based on severity
  if (report.color) {
    return report.color;
  }

  // Default colors based on severity
  if (report.severity === 'high') return '#D9534F';
  if (report.severity === 'medium') return '#FF9933';
  if (report.severity === 'low') return '#28A745';
  
  return '#6C757D'; // Default gray
}

/**
 * Get the appropriate status color for a report
 */
export function getStatusColor(status: string): string {
  return STATUS_COLORS[status as keyof typeof STATUS_COLORS] || STATUS_COLORS[STATUS_TYPES.SUBMITTED];
}

/**
 * Normalize status to standard format
 */
export function normalizeStatus(status: string): string {
  const normalizedStatus = status?.toLowerCase().trim();
  
  switch (normalizedStatus) {
    case 'submitted':
    case 'new':
    case 'pending':
      return STATUS_TYPES.SUBMITTED;
    case 'in progress':
    case 'inprogress':
    case 'processing':
    case 'working':
      return STATUS_TYPES.IN_PROGRESS;
    case 'under review':
    case 'reviewing':
    case 'review':
      return STATUS_TYPES.UNDER_REVIEW;
    case 'resolved':
    case 'completed':
    case 'fixed':
    case 'done':
      return STATUS_TYPES.RESOLVED;
    case 'rejected':
    case 'declined':
    case 'cancelled':
      return STATUS_TYPES.REJECTED;
    default:
      return STATUS_TYPES.SUBMITTED;
  }
}
