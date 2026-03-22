// Nominatim geocoding (free, no key needed)

export interface GeoResult {
  display_name: string;
  lat: number;
  lon: number;
}

export async function geocode(query: string): Promise<GeoResult[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=ch&limit=5`,
    { headers: { 'User-Agent': 'SwissCycloTourMVP/1.0' } }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return data.map((d: any) => ({
    display_name: d.display_name,
    lat: parseFloat(d.lat),
    lon: parseFloat(d.lon),
  }));
}
