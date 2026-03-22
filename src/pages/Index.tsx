import { useState, useCallback } from 'react';
import CycleMap from '@/components/CycleMap';
import RouteSidebar from '@/components/RouteSidebar';
import type { ORSRoute } from '@/lib/ors';
import type { POI } from '@/lib/overpass';

export default function Index() {
  const [route, setRoute] = useState<ORSRoute | null>(null);
  const [pois, setPois] = useState<POI[]>([]);
  const [visiblePOIs, setVisiblePOIs] = useState<Set<string>>(new Set(['picnic', 'hotel', 'viewpoint']));
  const [startMarker, setStartMarker] = useState<[number, number] | null>(null);
  const [endMarker, setEndMarker] = useState<[number, number] | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [clickMode, setClickMode] = useState<'start' | 'end'>('start');

  const handleMapClick = useCallback((latlng: { lat: number; lng: number }) => {
    const pos: [number, number] = [latlng.lat, latlng.lng];
    const label = `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`;

    if (clickMode === 'start' || (!startMarker && !endMarker)) {
      setStartMarker(pos);
      setStartInput(label);
      setClickMode('end');
    } else {
      setEndMarker(pos);
      setEndInput(label);
      setClickMode('start');
    }
  }, [clickMode, startMarker, endMarker]);

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <RouteSidebar
        route={route}
        pois={pois}
        visiblePOIs={visiblePOIs}
        onRouteChange={setRoute}
        onPOIsChange={setPois}
        onVisiblePOIsChange={setVisiblePOIs}
        onStartChange={setStartMarker}
        onEndChange={setEndMarker}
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
          startMarker={startMarker}
          endMarker={endMarker}
        />
      </div>
    </div>
  );
}
