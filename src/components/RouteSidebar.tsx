import { useState, useCallback, useRef } from 'react';
import { Search, MapPin, Mountain, Timer, TreePine, Hotel, Eye, Loader2, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { geocode, type GeoResult } from '@/lib/geocode';
import { getRoute, type ORSRoute } from '@/lib/ors';
import { fetchPOIsAlongRoute, type POI } from '@/lib/overpass';
import ElevationChart from './ElevationChart';

interface Props {
  route: ORSRoute | null;
  pois: POI[];
  visiblePOIs: Set<string>;
  onRouteChange: (route: ORSRoute | null) => void;
  onPOIsChange: (pois: POI[]) => void;
  onVisiblePOIsChange: (types: Set<string>) => void;
  onStartChange: (latlng: [number, number] | null) => void;
  onEndChange: (latlng: [number, number] | null) => void;
  startInput: string;
  endInput: string;
  onStartInputChange: (v: string) => void;
  onEndInputChange: (v: string) => void;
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

export default function RouteSidebar(props: Props) {
  const {
    route, pois, visiblePOIs,
    onRouteChange, onPOIsChange, onVisiblePOIsChange,
    onStartChange, onEndChange,
    startInput, endInput, onStartInputChange, onEndInputChange,
  } = props;

  const [loading, setLoading] = useState(false);
  const [startResults, setStartResults] = useState<GeoResult[]>([]);
  const [endResults, setEndResults] = useState<GeoResult[]>([]);
  const [selectedStart, setSelectedStart] = useState<GeoResult | null>(null);
  const [selectedEnd, setSelectedEnd] = useState<GeoResult | null>(null);
  const debounceRef = useRef<Record<string, NodeJS.Timeout>>({});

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
    const shortName = result.display_name.split(',').slice(0, 2).join(',');
    if (field === 'start') {
      setSelectedStart(result);
      onStartInputChange(shortName);
      setStartResults([]);
      onStartChange([result.lat, result.lon]);
    } else {
      setSelectedEnd(result);
      onEndInputChange(shortName);
      setEndResults([]);
      onEndChange([result.lat, result.lon]);
    }
  };

  const handleSearch = async () => {
    if (!selectedStart || !selectedEnd) {
      toast.error('Seleziona partenza e arrivo dalla lista');
      return;
    }
    setLoading(true);
    try {
      const r = await getRoute(
        [selectedStart.lon, selectedStart.lat],
        [selectedEnd.lon, selectedEnd.lat]
      );
      onRouteChange(r);
      toast.success('Percorso trovato!');

      // Fetch POIs
      const poiTypes = Array.from(visiblePOIs) as ('picnic' | 'hotel' | 'viewpoint')[];
      if (poiTypes.length > 0) {
        const foundPois = await fetchPOIsAlongRoute(r.coordinates, poiTypes);
        onPOIsChange(foundPois);
      }
    } catch (err: any) {
      toast.error(err.message || 'Errore nel calcolo del percorso');
      onRouteChange(null);
    } finally {
      setLoading(false);
    }
  };

  const togglePOI = (type: string) => {
    const next = new Set(visiblePOIs);
    if (next.has(type)) next.delete(type);
    else next.add(type);
    onVisiblePOIsChange(next);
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
              onStartInputChange(e.target.value);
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
              onEndInputChange(e.target.value);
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
