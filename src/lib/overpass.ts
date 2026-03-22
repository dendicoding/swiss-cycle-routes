// Overpass API for POI search along route

export interface POI {
  id: number;
  type: 'picnic' | 'hotel' | 'viewpoint';
  name: string;
  lat: number;
  lng: number;
}

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export async function fetchPOIsAlongRoute(
  coordinates: [number, number][], // [lat, lng]
  types: ('picnic' | 'hotel' | 'viewpoint')[]
): Promise<POI[]> {
  if (coordinates.length === 0 || types.length === 0) return [];

  // Sample points along route every ~5km to build search area
  const samplePoints = sampleRoute(coordinates, 20);
  
  // Build union of around queries
  const filters = types.map(t => {
    switch (t) {
      case 'picnic': return 'node["amenity"="picnic_site"]';
      case 'hotel': return 'node["tourism"="hotel"]["bicycle"="yes"]\n  nwr["tourism"="hotel"]["bicycle"="yes"]';
      case 'viewpoint': return 'node["tourism"="viewpoint"]';
    }
  });

  const arounds = samplePoints.map(p => `(around:2000,${p[0]},${p[1]})`).join('');
  
  const queries = filters.map(f => {
    const lines = f.split('\n').map(l => l.trim());
    return lines.map(l => `${l}${arounds};`).join('\n  ');
  });

  const query = `
[out:json][timeout:15];
(
  ${queries.join('\n  ')}
);
out center 200;`;

  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    body: `data=${encodeURIComponent(query)}`,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  if (!res.ok) throw new Error('Errore nella ricerca dei punti di interesse');

  const data = await res.json();
  const seen = new Set<string>();

  return (data.elements || [])
    .map((el: any) => {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (!lat || !lng) return null;

      const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (seen.has(key)) return null;
      seen.add(key);

      let type: POI['type'];
      if (el.tags?.amenity === 'picnic_site') type = 'picnic';
      else if (el.tags?.tourism === 'hotel') type = 'hotel';
      else if (el.tags?.tourism === 'viewpoint') type = 'viewpoint';
      else return null;

      return {
        id: el.id,
        type,
        name: el.tags?.name || (type === 'picnic' ? 'Area Picnic' : type === 'viewpoint' ? 'Punto panoramico' : 'Bike Hotel'),
        lat,
        lng,
      } as POI;
    })
    .filter(Boolean) as POI[];
}

function sampleRoute(coords: [number, number][], maxPoints: number): [number, number][] {
  if (coords.length <= maxPoints) return coords;
  const step = Math.floor(coords.length / maxPoints);
  const result: [number, number][] = [];
  for (let i = 0; i < coords.length; i += step) {
    result.push(coords[i]);
  }
  return result;
}
