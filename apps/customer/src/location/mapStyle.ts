// Quiet roads and labels keep the selected address readable. Leave building
// geometry to the native Google Maps layer so real footprints retain depth.
// Building availability depends on the provider's coverage at each location.
export const GRAYSCALE_MAP_STYLE = [
  { elementType: 'labels.text.fill', stylers: [{ color: '#6b7280' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#e8e9ed' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#e8e9ed' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#dce0e5' }] },
  { featureType: 'road.local', elementType: 'geometry', stylers: [{ color: '#e8e9ed' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#e1ebf2' }] },
];
