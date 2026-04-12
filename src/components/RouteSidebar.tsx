import { useState, useCallback, useRef, useEffect } from 'react';
import { Search, MapPin, Mountain, Timer, TreePine, Hotel, Eye, Loader2, Navigation, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { geocode, type GeoResult } from '@/lib/geocode';
import { getRoute, type ORSRoute } from '@/lib/ors';
import { fetchPOIsAlongRoute, type POI } from '@/lib/overpass';
import type { RoutePoint } from '@/lib/types';
import ElevationChart from './ElevationChart';

const RECENT_KEY = 'swiss-cycle-recent-routes';
const MAX_RECENT = 5;

interface RecentRoute {
  startPoint: RoutePoint;
  endPoint: RoutePoint;
}

function loadRecentRoutes(): RecentRoute[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function saveRecentRoute(start: RoutePoint, end: RoutePoint): RecentRoute[] {
  const prev = loadRecentRoutes().filter(
    r => !(r.startPoint.label === start.label && r.endPoint.label === end.label)
  );
  const updated = [{ startPoint: start, endPoint: end }, ...prev].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  return updated;
}

interface Props {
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
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-secondary/60">
      <div className={`rounded-md p-1.5 ${color}`}>
        <Icon className="h-3.5 w-3.5 text-primary-foreground" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-semibold tabular-nums">{value}</div>
      </div>
    </div>
  );
}

export default function RouteSidebar({
  route, pois, visiblePOIs,
  startPoint, endPoint,
  setRoute, setPois, setStartPoint, setEndPoint, togglePOI,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [recentRoutes, setRecentRoutes] = useState<RecentRoute[]>(() => loadRecentRoutes());
  const [startInput, setStartInput] = useState(startPoint?.label ?? '');
  const [endInput, setEndInput] = useState(endPoint?.label ?? '');
  const [startResults, setStartResults] = useState<GeoResult[]>([]);
  const [endResults, setEndResults] = useState<GeoResult[]>([]);
  const debounceRef = useRef<Record<string, NodeJS.Timeout>>({});

  // Sync inputs when points change externally (e.g. map click)
  useEffect(() => { setStartInput(startPoint?.label ?? ''); }, [startPoint]);
  useEffect(() => { setEndInput(endPoint?.label ?? ''); }, [endPoint]);

  const debouncedGeocode = useCallback((query: string, field: 'start' | 'end') => {
    if (debounceRef.current[field]) clearTimeout(debounceRef.current[field]);
    if (query.length < 3) {
      field === 'start' ? setStartResults([]) : setEndResults([]);
      return;
    }
    debounceRef.current[field] = setTimeout(async () => {
      const results = await geocode(query);
      field === 'start' ? setStartResults(results) : setEndResults(results);
    }, 400);
  }, []);

  const selectLocation = (result: GeoResult, field: 'start' | 'end') => {
    const label = result.display_name.split(',').slice(0, 2).join(',');
    const point: RoutePoint = { lat: result.lat, lng: result.lon, label };
    if (field === 'start') {
      setStartPoint(point);
      setStartResults([]);
    } else {
      setEndPoint(point);
      setEndResults([]);
    }
  };

  const handleSearch = async () => {
    if (!startPoint || !endPoint) {
      toast.error('Seleziona partenza e arrivo (cerca o clicca sulla mappa)');
      return;
    }
    setLoading(true);
    try {
      const r = await getRoute(
        [startPoint.lng, startPoint.lat],
        [endPoint.lng, endPoint.lat]
      );
      setRoute(r);
      setRecentRoutes(saveRecentRoute(startPoint, endPoint));
      toast.success('Percorso trovato!');

      const poiTypes = Array.from(visiblePOIs) as ('picnic' | 'hotel' | 'viewpoint')[];
      if (poiTypes.length > 0) {
        const foundPois = await fetchPOIsAlongRoute(r.coordinates, poiTypes);
        setPois(foundPois);
      }
    } catch (err: any) {
      toast.error(err.message || 'Errore nel calcolo del percorso');
      setRoute(null);
    } finally {
      setLoading(false);
    }
  };

  const picnicCount = pois.filter(p => p.type === 'picnic').length;
  const hotelCount = pois.filter(p => p.type === 'hotel').length;
  const viewpointCount = pois.filter(p => p.type === 'viewpoint').length;

  return (
    <aside className="w-[380px] shrink-0 h-screen overflow-y-auto scrollbar-thin bg-card border-r border-border flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-border">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Navigation className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-none">Veloland Svizzera</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">Cicloturismo open-source</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 space-y-3 border-b border-border">
        <div className="relative">
          <div className="absolute left-2.5 top-2.5">
            <div className="w-2 h-2 rounded-full bg-swiss-green" />
          </div>
          <Input
            placeholder="Partenza (es. Berna)"
            value={startInput}
            onChange={(e) => {
              setStartInput(e.target.value);
              debouncedGeocode(e.target.value, 'start');
            }}
            className="pl-7 h-9 text-sm"
          />
          {startResults.length > 0 && (
            <div className="absolute z-50 mt-1 w-full bg-card border border-border rounded-lg shadow-lg overflow-hidden">
              {startResults.map((r, i) => (
                <button
                  key={i}
                  onClick={() => selectLocation(r, 'start')}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-secondary/80 transition-colors border-b border-border last:border-0"
                >
                  {r.display_name.split(',').slice(0, 3).join(',')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <div className="absolute left-2.5 top-2.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
          </div>
          <Input
            placeholder="Arrivo (es. Zurigo)"
            value={endInput}
            onChange={(e) => {
              setEndInput(e.target.value);
              debouncedGeocode(e.target.value, 'end');
            }}
            className="pl-7 h-9 text-sm"
          />
          {endResults.length > 0 && (
            <div className="absolute z-50 mt-1 w-full bg-card border border-border rounded-lg shadow-lg overflow-hidden">
              {endResults.map((r, i) => (
                <button
                  key={i}
                  onClick={() => selectLocation(r, 'end')}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-secondary/80 transition-colors border-b border-border last:border-0"
                >
                  {r.display_name.split(',').slice(0, 3).join(',')}
                </button>
              ))}
            </div>
          )}
        </div>

        <Button
          onClick={handleSearch}
          disabled={loading}
          className="w-full h-9 text-sm font-medium"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Search className="h-4 w-4 mr-2" />
          )}
          Calcola Percorso
        </Button>
        <p className="text-[10px] text-muted-foreground text-center">
          Oppure clicca sulla mappa per scegliere i punti
        </p>
      </div>

      {/* Recent Routes */}
      {recentRoutes.length > 0 && (
        <div className="p-4 border-b border-border space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Clock className="h-3 w-3" /> Recenti
          </h2>
          {recentRoutes.map((r, i) => (
            <button
              key={i}
              onClick={() => { setStartPoint(r.startPoint); setEndPoint(r.endPoint); }}
              className="w-full text-left px-3 py-2 rounded-lg bg-secondary/50 hover:bg-secondary/80 transition-colors text-xs"
            >
              <span className="text-swiss-green font-medium">{r.startPoint.label}</span>
              <span className="text-muted-foreground mx-1">→</span>
              <span className="font-medium">{r.endPoint.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Route Stats */}
      {route && (
        <div className="p-4 border-b border-border space-y-3 animate-fade-up">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Statistiche</h2>
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              icon={MapPin}
              label="Distanza"
              value={`${(route.distance / 1000).toFixed(1)} km`}
              color="bg-primary"
            />
            <StatCard
              icon={Timer}
              label="Durata"
              value={`${Math.floor(route.duration / 3600)}h ${Math.round((route.duration % 3600) / 60)}m`}
              color="bg-swiss-blue"
            />
            <StatCard
              icon={Mountain}
              label="Dislivello +"
              value={`${Math.round(route.ascent)} m`}
              color="bg-swiss-green"
            />
            <StatCard
              icon={Mountain}
              label="Dislivello −"
              value={`${Math.round(route.descent)} m`}
              color="bg-muted-foreground"
            />
          </div>

          {/* POI counts */}
          {pois.length > 0 && (
            <div className="flex gap-3 text-xs text-muted-foreground">
              {picnicCount > 0 && (
                <span className="flex items-center gap-1">
                  <TreePine className="h-3 w-3" /> {picnicCount} picnic
                </span>
              )}
              {hotelCount > 0 && (
                <span className="flex items-center gap-1">
                  <Hotel className="h-3 w-3" /> {hotelCount} hotel
                </span>
              )}
              {viewpointCount > 0 && (
                <span className="flex items-center gap-1">
                  <Eye className="h-3 w-3" /> {viewpointCount} panoramici
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Elevation */}
      {route && route.elevationProfile.length > 0 && (
        <div className="p-4 border-b border-border">
          <ElevationChart data={route.elevationProfile} />
        </div>
      )}

      {/* Filters */}
      <div className="p-4 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Filtri POI</h2>
        {[
          { type: 'picnic', label: 'Aree Picnic', icon: TreePine, desc: 'amenity=picnic_site' },
          { type: 'hotel', label: 'Bike Hotel', icon: Hotel, desc: 'tourism=hotel + bicycle=yes' },
          { type: 'viewpoint', label: 'Punti panoramici', icon: Eye, desc: 'tourism=viewpoint' },
        ].map(f => (
          <label key={f.type} className="flex items-center justify-between cursor-pointer group">
            <div className="flex items-center gap-2.5">
              <f.icon className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              <div>
                <div className="text-sm font-medium">{f.label}</div>
                <div className="text-[10px] text-muted-foreground font-mono">{f.desc}</div>
              </div>
            </div>
            <Switch
              checked={visiblePOIs.has(f.type)}
              onCheckedChange={() => togglePOI(f.type)}
            />
          </label>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-auto p-4 border-t border-border">
        <p className="text-[10px] text-muted-foreground text-center leading-relaxed">
          Dati © OpenStreetMap · Routing © OpenRouteService · Tiles © CyclOSM
        </p>
      </div>
    </aside>
  );
}
