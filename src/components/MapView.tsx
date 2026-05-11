import { useRef, useEffect, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getRoute } from '@/lib/ors';
import type { ORSRoute } from '@/lib/ors';
import RouteInfo from './RouteInfo';

// Fix Leaflet default icons broken by Vite's asset pipeline
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

const SWISS_CENTER: [number, number] = [46.8, 8.23];

function makePinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    html: `<div style="
      width:32px;height:32px;border-radius:50%;
      background:${color};
      display:flex;align-items:center;justify-content:center;
      color:white;font-size:14px;font-weight:700;
      box-shadow:0 2px 8px rgba(0,0,0,0.25);
      border:2px solid white;
    ">${label}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -34],
    className: '',
  });
}

const startIcon = makePinIcon('#16a34a', 'A');
const endIcon = makePinIcon('#dc2626', 'B');

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const startMarkerRef = useRef<L.Marker | null>(null);
  const endMarkerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  // Refs mirror state to prevent stale closures inside the Leaflet click handler
  const startPointRef = useRef<[number, number] | null>(null);
  const endPointRef = useRef<[number, number] | null>(null);

  const [startPoint, setStartPoint] = useState<[number, number] | null>(null);
  const [endPoint, setEndPoint] = useState<[number, number] | null>(null);
  const [route, setRoute] = useState<ORSRoute | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, { center: SWISS_CENTER, zoom: 8 });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    const handleClick = async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const point: [number, number] = [lat, lng];

      if (!startPointRef.current) {
        // First click: place start marker
        startMarkerRef.current?.remove();
        startMarkerRef.current = L.marker(point, { icon: startIcon })
          .bindPopup('Partenza')
          .addTo(map);
        startPointRef.current = point;
        setStartPoint(point);

      } else if (!endPointRef.current) {
        // Second click: place end marker, then calculate route
        endMarkerRef.current?.remove();
        endMarkerRef.current = L.marker(point, { icon: endIcon })
          .bindPopup('Arrivo')
          .addTo(map);
        endPointRef.current = point;
        setEndPoint(point);

        const start = startPointRef.current;
        setLoading(true);
        setError(null);
        setRoute(null);
        try {
          // ORS input: [lng, lat] — route.coordinates returns [lat, lng] for Leaflet
          const result = await getRoute([start[1], start[0]], [lng, lat]);
          setRoute(result);

          polylineRef.current?.remove();
          const line = L.polyline(result.coordinates, {
            color: '#3b82f6',
            weight: 5,
            opacity: 0.85,
          }).addTo(map);
          polylineRef.current = line;

          map.fitBounds(line.getBounds(), { padding: [40, 40] });
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Errore nel calcolo del percorso');
        } finally {
          setLoading(false);
        }

      } else {
        // Third click: reset everything and begin a new selection with this point as start
        startMarkerRef.current?.remove();
        endMarkerRef.current?.remove();
        polylineRef.current?.remove();
        startMarkerRef.current = null;
        endMarkerRef.current = null;
        polylineRef.current = null;
        endPointRef.current = null;
        setEndPoint(null);
        setRoute(null);
        setError(null);

        startMarkerRef.current = L.marker(point, { icon: startIcon })
          .bindPopup('Partenza')
          .addTo(map);
        startPointRef.current = point;
        setStartPoint(point);
      }
    };

    map.on('click', handleClick);

    return () => {
      map.off('click', handleClick);
      startMarkerRef.current?.remove();
      endMarkerRef.current?.remove();
      polylineRef.current?.remove();
      startMarkerRef.current = null;
      endMarkerRef.current = null;
      polylineRef.current = null;
      startPointRef.current = null;
      endPointRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 1001 }}>
        <RouteInfo
          startPoint={startPoint}
          endPoint={endPoint}
          route={route}
          loading={loading}
          error={error}
        />
      </div>
    </div>
  );
}
