export const getCapabilities = (serviceId: string, serviceName: string) => {
  const caps: Record<string, string[]> = {
    'firebase_rtdb': ['Realtime JSON Database', 'Offline Support', 'Data Sync across clients', 'Database Rules security'],
    'firestore': ['Scalable NoSQL', 'Realtime updates', 'Expressive queries', 'Offline support'],
    'storage': ['Object storage', 'Secure uploads/downloads', 'Scalable capacity'],
    'vision': ['Image Labeling', 'Face & Landmark Detection', 'Optical Character Recognition (OCR)', 'Explicit Content Detection'],
    'translate': ['Dynamic text translation', 'Language detection', 'Glossary support', 'Model customization'],
    'geocoding': ['Convert addresses to coordinates', 'Convert coordinates to addresses'],
    'drive': ['Cloud file storage', 'File sharing & permissions', 'Drive search'],
    'youtube': ['Channel analytics', 'Video publishing', 'Playlist management'],
    'gmail': ['Send emails seamlessly', 'Read inbox', 'Modify labels & filters'],
  };
  
  if (caps[serviceId]) return caps[serviceId];
  
  // Generic fallbacks
  if (serviceName.toLowerCase().includes('maps')) return ['Location queries', 'Mapping integrations', 'Spatial data'];
  if (serviceName.toLowerCase().includes('cloud')) return ['Google Cloud Infrastructure', 'Scalable resources', 'Enterprise grade security'];
  if (serviceName.toLowerCase().includes('api')) return ['RESTful endpoint', 'JSON data exchange', 'Authorized access'];
  
  return ['Standard API Integration', 'Data reading and writing', 'Service consumption'];
};
