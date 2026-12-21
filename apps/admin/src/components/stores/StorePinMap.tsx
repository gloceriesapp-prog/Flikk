'use client';

// Drag (or click) to put a store's pin on its door. Riders navigate to this
// exact point and customers see it on Track Order, so a pin left at an area's
// centre sends them to the wrong spot. Client-only (Leaflet touches window):
// load it with next/dynamic, ssr:false, like the dispatch map. OpenStreetMap
// tiles, no key, no paid service.

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

// Launch zone (Kaup / outer Udupi) when the store has no pin yet.
const ZONE_CENTER: [number, number] = [13.2167, 74.7667];

const PIN = L.divIcon({
  className: '',
  html: '<span style="display:block;width:22px;height:22px;border-radius:9999px;background:#101214;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,0.3),0 2px 6px rgba(0,0,0,0.35)"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const round = (value: number) => Math.round(value * 1e7) / 1e7;

function ClickToMove({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({ click: event => onChange(round(event.latlng.lat), round(event.latlng.lng)) });
  return null;
}

// Typed coordinates (or a reset) move the view to the pin when it leaves the screen.
function FollowPin({ pin }: { pin: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (pin && !map.getBounds().contains(pin)) map.setView(pin, Math.max(map.getZoom(), 17));
  }, [map, pin]);
  return null;
}

export default function StorePinMap({ lat, lng, disabled, onChange }: {
  lat: number | null;
  lng: number | null;
  disabled?: boolean;
  onChange: (lat: number, lng: number) => void;
}) {
  const pin: [number, number] | null = lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
    ? [lat, lng] : null;
  return (
    <div>
      <div className="h-[320px] overflow-hidden rounded-2xl border border-border">
        <MapContainer center={pin ?? ZONE_CENTER} zoom={pin ? 18 : 13} scrollWheelZoom className="h-full w-full" style={{ background: '#eef1f5' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <FollowPin pin={pin} />
          {!disabled && <ClickToMove onChange={onChange} />}
          {pin && (
            <Marker
              position={pin}
              icon={PIN}
              draggable={!disabled}
              eventHandlers={{ dragend: event => { const at = (event.target as L.Marker).getLatLng(); onChange(round(at.lat), round(at.lng)); } }}
            />
          )}
        </MapContainer>
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {pin ? 'Drag the pin, or click the map, so it sits on the shop’s door. Riders go to this exact point.' : 'Click the map on the shop’s door to set its location.'}
      </p>
    </div>
  );
}
