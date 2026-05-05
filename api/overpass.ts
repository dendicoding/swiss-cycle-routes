type PoiType = 'picnic' | 'hotel' | 'viewpoint';

interface OverpassRequestBody {
  coordinates?: [number, number][];
  types?: PoiType[];
}

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export default async function handler(req: any, res: any): Promise<void> {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body as OverpassRequestBody);
    const coordinates = Array.isArray(body.coordinates) ? body.coordinates : [];
    const types = Array.isArray(body.types)
      ? body.types.filter((type): type is PoiType => type === 'picnic' || type === 'hotel' || type === 'viewpoint')
      : [];

    if (coordinates.length === 0 || types.length === 0) {
      res.status(200).json({ elements: [] });
      return;
    }

    const query = buildQuery(coordinates, types);
    const upstream = await fetch(OVERPASS_URL, {
      method: 'POST',
      body: `data=${encodeURIComponent(query)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const responseText = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('Content-Type') ?? 'application/json');
    res.send(responseText);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Errore nel proxy Overpass';
    res.status(500).json({ error: message });
  }
}

function buildQuery(coordinates: [number, number][], types: PoiType[]): string {
  const samplePoints = sampleRoute(coordinates, 20);
  const around = `(around:2000,${samplePoints.map(p => `${p[0]},${p[1]}`).join(',')})`;
  const stmt = (selector: string) => `  ${selector}${around};`;

  const statements: string[] = [];
  for (const type of types) {
    switch (type) {
      case 'picnic':
        statements.push(stmt('node["amenity"="picnic_site"]'));
        break;
      case 'hotel':
        statements.push(stmt('node["tourism"="hotel"]["bicycle"="yes"]'));
        statements.push(stmt('way["tourism"="hotel"]["bicycle"="yes"]'));
        statements.push(stmt('relation["tourism"="hotel"]["bicycle"="yes"]'));
        break;
      case 'viewpoint':
        statements.push(stmt('node["tourism"="viewpoint"]'));
        statements.push(stmt('way["tourism"="viewpoint"]'));
        break;
    }
  }

  return `[out:json][timeout:25];
(
${statements.join('\n')}
);
out center 200;`;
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

function setCorsHeaders(res: any): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}