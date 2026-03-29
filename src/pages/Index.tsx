import { useState, useCallback } from 'react';
import CycleMap from '@/components/CycleMap';
import RouteSidebar from '@/components/RouteSidebar';
import type { ORSRoute } from '@/lib/ors';
import type { POI } from '@/lib/overpass';
import type { RoutePoint } from '@/lib/types';

export default function Index() {
  const [route, setRoute] = useState<ORSRoute | null>(null);
  const [pois, setPois] = useState<POI[]>([]);
  const [visiblePOIs, setVisiblePOIs] = useState<Set<string>>(new Set(['picnic', 'hotel', 'viewpoint']));
  const [startPoint, setStartPoint] = useState<RoutePoint | null>(null);
  const [endPoint, setEndPoint] = useState<RoutePoint | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');

  const handleStartPointChange = useCallback((p: RoutePoint | null) => {
    setStartPoint(p);
    setStartInput(p?.label ?? '');
  }, []);

  const handleEndPointChange = useCallback((p: RoutePoint | null) => {
    setEndPoint(p);
    setEndInput(p?.label ?? '');
  }, []);

  const handleMapClick = useCallback((latlng: { lat: number; lng: number }) => {
    const label = `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`;
    const point: RoutePoint = { lat: latlng.lat, lng: latlng.lng, label };

    if (!startPoint) {
      handleStartPointChange(point);
    } else if (!endPoint) {
      handleEndPointChange(point);
    } else {
      // Both set — start a new cycle: new start, clear end
      handleStartPointChange(point);
      handleEndPointChange(null);
    }
  }, [startPoint, endPoint, handleStartPointChange, handleEndPointChange]);

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <RouteSidebar
        route={route}
        pois={pois}
        visiblePOIs={visiblePOIs}
        onRouteChange={setRoute}
        onPOIsChange={setPois}
        onVisiblePOIsChange={setVisiblePOIs}
        startPoint={startPoint}
        endPoint={endPoint}
        onStartPointChange={handleStartPointChange}
        onEndPointChange={handleEndPointChange}
        startInput={startInput}
        endInput={endInput}
        onStartInputChange={setStartInput}
        onEndInputChange={setEndInput}
      />
      <div className="flex-1 relative">
        <CycleMap
          route={route}
          pois={pois}
          visiblePOIs={visiblePOIs}
          onMapClick={handleMapClick}
          startMarker={startPoint ? [startPoint.lat, startPoint.lng] : null}
          endMarker={endPoint ? [endPoint.lat, endPoint.lng] : null}
        />
      </div>
    </div>
  );
}
