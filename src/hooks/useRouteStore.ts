import { useState, useRef, useCallback } from 'react';
import type { ORSRoute } from '@/lib/ors';
import type { POI } from '@/lib/overpass';
import type { RoutePoint } from '@/lib/types';

export interface RouteStore {
  route: ORSRoute | null;
  pois: POI[];
  visiblePOIs: Set<string>;
  startPoint: RoutePoint | null;
  endPoint: RoutePoint | null;
  setRoute: (route: ORSRoute | null) => void;
  setPois: (pois: POI[]) => void;
  setStartPoint: (point: RoutePoint | null) => void;
  setEndPoint: (point: RoutePoint | null) => void;
  togglePOI: (type: string) => void;
  handleMapClick: (latlng: { lat: number; lng: number }) => void;
}

export function useRouteStore(): RouteStore {
  const [route, setRoute] = useState<ORSRoute | null>(null);
  const [pois, setPois] = useState<POI[]>([]);
  const [visiblePOIs, setVisiblePOIs] = useState<Set<string>>(
    new Set(['picnic', 'hotel', 'viewpoint'])
  );
  const [startPoint, setStartPointState] = useState<RoutePoint | null>(null);
  const [endPoint, setEndPointState] = useState<RoutePoint | null>(null);

  // Refs so handleMapClick never captures stale values
  const startPointRef = useRef<RoutePoint | null>(null);
  const endPointRef = useRef<RoutePoint | null>(null);

  const setStartPoint = useCallback((p: RoutePoint | null) => {
    startPointRef.current = p;
    setStartPointState(p);
  }, []);

  const setEndPoint = useCallback((p: RoutePoint | null) => {
    endPointRef.current = p;
    setEndPointState(p);
  }, []);

  const togglePOI = useCallback((type: string) => {
    setVisiblePOIs(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type); else next.add(type);
      return next;
    });
  }, []);

  const handleMapClick = useCallback((latlng: { lat: number; lng: number }) => {
    const label = `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`;
    const point: RoutePoint = { lat: latlng.lat, lng: latlng.lng, label };
    if (!startPointRef.current) {
      setStartPoint(point);
    } else if (!endPointRef.current) {
      setEndPoint(point);
    } else {
      // Both set — start a new cycle: new start, clear end
      setStartPoint(point);
      setEndPoint(null);
    }
  }, [setStartPoint, setEndPoint]);

  return {
    route, pois, visiblePOIs, startPoint, endPoint,
    setRoute, setPois, setStartPoint, setEndPoint,
    togglePOI, handleMapClick,
  };
}
