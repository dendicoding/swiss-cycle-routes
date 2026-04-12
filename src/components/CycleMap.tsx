import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ORSRoute } from '@/lib/ors';
import type { POI } from '@/lib/overpass';
import type { RoutePoint } from '@/lib/types';

// Fix default marker icons
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

const SWISS_CENTER: [number, number] = [46.8, 8.23];

interface Props {
  route: ORSRoute | null;
  pois: POI[];
  visiblePOIs: Set<string>;
  startPoint: RoutePoint | null;
  endPoint: RoutePoint | null;
  onMapClick: (latlng: { lat: number; lng: number }) => void;
}

function createSvgIcon(color: string, symbol: string) {
  return L.divIcon({
    html: `<div style="
      width:32px;height:32px;border-radius:50%;
      background:${color};
      display:flex;align-items:center;justify-content:center;
      color:white;font-size:14px;font-weight:600;
      box-shadow:0 2px 8px rgba(0,0,0,0.25);
      border:2px solid white;
    ">${symbol}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -34],
    className: '',
  });
}

const poiIcons = {
  picnic: createSvgIcon('#3b9c5e', '🧺'),
  hotel: createSvgIcon('#4a8fe7', '🏨'),
  viewpoint: createSvgIcon('#e0792d', '👁'),
};

const startIcon = createSvgIcon('#16a34a', 'A');
const endIcon = createSvgIcon('#dc2626', 'B');

function FitBounds({ route }: { route: ORSRoute | null }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (route && route.coordinates.length > 1) {
      const bounds = L.latLngBounds(route.coordinates.map(c => [c[0], c[1]]));
      map.fitBounds(bounds, { padding: [40, 40] });
      fitted.current = true;
    }
  }, [route, map]);

  return null;
}

function ClickHandler({ onClick }: { onClick: Props['onMapClick'] }) {
  const map = useMap();
  useEffect(() => {
    const handler = (e: L.LeafletMouseEvent) => onClick(e.latlng);
    map.on('click', handler);
    return () => { map.off('click', handler); };
  }, [map, onClick]);
  return null;
}

export default function CycleMap({ route, pois, visiblePOIs, startPoint, endPoint, onMapClick }: Props) {
  const startMarker = startPoint ? [startPoint.lat, startPoint.lng] as [number, number] : null;
  const endMarker = endPoint ? [endPoint.lat, endPoint.lng] as [number, number] : null;

  return (
    <MapContainer
      center={SWISS_CENTER}
      zoom={8}
      className="h-full w-full"
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.cyclosm.org">CyclOSM</a> &copy; <a href="https://www.openstreetmap.org">OSM</a>'
        url="https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png"
        maxZoom={20}
      />
      <ClickHandler onClick={onMapClick} />
      <FitBounds route={route} />

      {route && (
        <Polyline
          positions={route.coordinates}
          pathOptions={{ color: '#dc2626', weight: 4, opacity: 0.85 }}
        />
      )}

      {startMarker && (
        <Marker position={startMarker} icon={startIcon}>
          <Popup>Partenza</Popup>
        </Marker>
      )}
      {endMarker && (
        <Marker position={endMarker} icon={endIcon}>
          <Popup>Arrivo</Popup>
        </Marker>
      )}

      {pois
        .filter(p => visiblePOIs.has(p.type))
        .map(p => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={poiIcons[p.type]}>
            <Popup>
              <strong>{p.name}</strong>
              <br />
              <span className="text-xs text-muted-foreground capitalize">{
                p.type === 'picnic' ? 'Area Picnic' :
                p.type === 'hotel' ? 'Bike Hotel' : 'Punto panoramico'
              }</span>
            </Popup>
          </Marker>
        ))}
    </MapContainer>
  );
}
