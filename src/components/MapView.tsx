import { useRef, useEffect, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getRoute } from '@/lib/ors';
import type { ORSRoute } from '@/lib/ors';
import type { Session } from '@supabase/supabase-js';
import { toast } from 'sonner';
import AuthPanel from './AuthPanel';
import RouteInfo from './RouteInfo';
import {
  getSupabaseSession,
  getUserProfile,
  listPathsForUser,
  savePathForUser,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  supabase,
  type PathHistoryItem,
  type UserProfile,
} from '@/lib/supabase';
import type { RoutePoint } from '@/lib/types';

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
  const startPointRef = useRef<RoutePoint | null>(null);
  const endPointRef = useRef<RoutePoint | null>(null);

  const [startPoint, setStartPoint] = useState<RoutePoint | null>(null);
  const [endPoint, setEndPoint] = useState<RoutePoint | null>(null);
  const [route, setRoute] = useState<ORSRoute | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [history, setHistory] = useState<PathHistoryItem[]>([]);
  const [authLoading, setAuthLoading] = useState(true);

  const hydrateUserData = useCallback(async (userId: string) => {
    const [userProfile, userHistory] = await Promise.all([
      getUserProfile(userId),
      listPathsForUser(userId),
    ]);
    setProfile(userProfile);
    setHistory(userHistory);
  }, []);

  const syncAuthState = useCallback(async () => {
    const currentSession = await getSupabaseSession();
    setSession(currentSession);
    if (currentSession) {
      await hydrateUserData(currentSession.user.id);
    } else {
      setProfile(null);
      setHistory([]);
    }
    setAuthLoading(false);
  }, [hydrateUserData]);

  useEffect(() => {
    void syncAuthState();

    const { data } = supabase!.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        await hydrateUserData(nextSession.user.id);
      } else {
        setProfile(null);
        setHistory([]);
      }
      setAuthLoading(false);
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, [hydrateUserData, syncAuthState]);

  const saveHistory = useCallback(async (start: RoutePoint, end: RoutePoint) => {
    if (!session) return;

    const saved = await savePathForUser({
      userUuid: session.user.id,
      startPoint: start,
      endPoint: end,
      picnic: false,
      hotel: false,
      landscape: false,
    });

    setHistory(prev => [saved, ...prev.filter(item => item.uuid !== saved.uuid)].slice(0, 5));
  }, [session]);

  const runRouteCalculation = useCallback(async (start: RoutePoint, end: RoutePoint, shouldSaveHistory: boolean) => {
    if (!mapRef.current) return;

    setLoading(true);
    setError(null);
    setRoute(null);

    try {
      const result = await getRoute([start.lng, start.lat], [end.lng, end.lat]);
      setRoute(result);

      polylineRef.current?.remove();
      const line = L.polyline(result.coordinates, {
        color: '#3b82f6',
        weight: 5,
        opacity: 0.85,
      }).addTo(mapRef.current);
      polylineRef.current = line;

      mapRef.current.fitBounds(line.getBounds(), { padding: [40, 40] });

      if (shouldSaveHistory) {
        if (!session) {
          toast.info('Accedi per salvare la cronologia sul tuo account.');
        } else {
          await saveHistory(start, end);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Errore nel calcolo del percorso');
    } finally {
      setLoading(false);
    }
  }, [saveHistory, session]);

  const handleHistorySelect = useCallback(async (item: PathHistoryItem) => {
    const start = item.startPoint;
    const end = item.endPoint;
    startMarkerRef.current?.remove();
    endMarkerRef.current?.remove();
    startMarkerRef.current = L.marker([start.lat, start.lng], { icon: startIcon })
      .bindPopup('Partenza')
      .addTo(mapRef.current!);
    endMarkerRef.current = L.marker([end.lat, end.lng], { icon: endIcon })
      .bindPopup('Arrivo')
      .addTo(mapRef.current!);
    startPointRef.current = start;
    endPointRef.current = end;
    setStartPoint(start);
    setEndPoint(end);
    await runRouteCalculation(start, end, false);
  }, [runRouteCalculation]);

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
      const point: RoutePoint = { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };

      if (!startPointRef.current) {
        // First click: place start marker
        startMarkerRef.current?.remove();
        startMarkerRef.current = L.marker([lat, lng], { icon: startIcon })
          .bindPopup('Partenza')
          .addTo(map);
        startPointRef.current = point;
        setStartPoint(point);

      } else if (!endPointRef.current) {
        // Second click: place end marker, then calculate route
        endMarkerRef.current?.remove();
        endMarkerRef.current = L.marker([lat, lng], { icon: endIcon })
          .bindPopup('Arrivo')
          .addTo(map);
        endPointRef.current = point;
        setEndPoint(point);
        await runRouteCalculation(startPointRef.current, point, true);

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

        startMarkerRef.current = L.marker([lat, lng], { icon: startIcon })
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
      <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 1001 }}>
        <AuthPanel
          session={session}
          profile={profile}
          history={history}
          loading={loading || authLoading}
          onLogin={async (email, password) => {
            await signInWithEmail(email, password);
            toast.success('Login effettuato');
          }}
          onSignup={async (email, username, password) => {
            const nextSession = await signUpWithEmail(email, password, username);
            toast.success(nextSession ? 'Account creato' : 'Account creato. Controlla la tua email per confermare l\'account.');
          }}
          onSignOut={async () => {
            await signOut();
            toast.success('Logout effettuato');
          }}
          onSelectHistory={async (item) => {
            await handleHistorySelect(item);
          }}
        />
      </div>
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
