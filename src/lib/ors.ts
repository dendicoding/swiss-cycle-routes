// OpenRouteService API helper
// Get a free API key at https://openrouteservice.org/dev/#/signup
// Set VITE_ORS_API_KEY in your .env file (see .env.example)

const ORS_API_KEY = getOrsApiKey();

const ORS_BASE = 'https://api.openrouteservice.org';

export interface ORSRoute {
  coordinates: [number, number][];
  distance: number; // meters
  duration: number; // seconds
  ascent: number;
  descent: number;
  elevationProfile: { distance: number; elevation: number }[];
}

export async function getRoute(
  start: [number, number], // [lng, lat]
  end: [number, number]
): Promise<ORSRoute> {
  if (!ORS_API_KEY) {
    throw new Error('Inserisci la tua ORS_API_KEY in .env come VITE_ORS_API_KEY — registrati gratis su openrouteservice.org');
  }
  
  const res = await fetch(`${ORS_BASE}/v2/directions/cycling-mountain`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: ORS_API_KEY,
    },
    body: JSON.stringify({
      coordinates: [start, end],
      elevation: true,
      instructions: false,
    }),
  });
  
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.error('[ORS] error response:', err);
    throw new Error(err?.error?.message || 'Percorso non trovato. Prova due punti diversi.');
  }
  
  const data = await res.json();
  const route = data.routes[0];
  const geom = route.geometry;

  console.log('📍 Rotta ricevuta:', route);
  console.log('📐 Distanza:', route.summary.distance, 'metri');
  console.log('⏱️ Durata:', route.summary.duration, 'secondi');
  
  // Decode geometry (ORS returns encoded polyline with elevation)
  const coords = decodePolyline(geom);
  
  // Build elevation profile
  let cumulDist = 0;
  const elevationProfile: ORSRoute['elevationProfile'] = coords.map((c, i) => {
    if (i > 0) {
      const prev = coords[i - 1];
      cumulDist += haversine(prev[0], prev[1], c[0], c[1]);
    }
    return { distance: cumulDist, elevation: c[2] || 0 };
  });
  
  return {
    coordinates: coords.map(c => [c[0], c[1]]), // [lat, lng] for Leaflet
    distance: route.summary.distance,
    duration: route.summary.duration,
    ascent: route.summary.ascent || 0,
    descent: route.summary.descent || 0,
    elevationProfile,
  };
}

function decodePolyline(encoded: string): [number, number, number][] {
  const coords: [number, number, number][] = [];
  let index = 0;
  let lat = 0, lng = 0, alt = 0;
  
  while (index < encoded.length) {
    let shift = 0, result = 0, byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    
    shift = 0; result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    
    shift = 0; result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    alt += (result & 1) ? ~(result >> 1) : (result >> 1);
    
    coords.push([lat / 1e5, lng / 1e5, alt / 100]);
  }
  return coords;
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
  Math.sin(dLat / 2) ** 2 +
  Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getOrsApiKey(): string | undefined {
  const runtimeKey = typeof window !== 'undefined' ? window.__ENV__?.VITE_ORS_API_KEY : undefined;
  const buildTimeKey = import.meta.env.VITE_ORS_API_KEY;
  return runtimeKey?.trim() || buildTimeKey?.trim();
}

