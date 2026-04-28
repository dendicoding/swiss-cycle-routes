type PoiType = 'picnic' | 'hotel' | 'viewpoint';

interface OverpassRequestBody {
  coordinates?: [number, number][];
  types?: PoiType[];
}

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return corsResponse(null, 204);
  }

  if (request.method !== 'POST') {
    return corsResponse(jsonResponse({ error: 'Method not allowed' }, 405), 405);
  }

  try {
    const body = (await request.json()) as OverpassRequestBody;
    const coordinates = Array.isArray(body.coordinates) ? body.coordinates : [];
    const types = Array.isArray(body.types)
      ? body.types.filter((type): type is PoiType => type === 'picnic' || type === 'hotel' || type === 'viewpoint')
      : [];

    if (coordinates.length === 0 || types.length === 0) {
      return corsResponse(jsonResponse({ elements: [] }));
    }

    const query = buildQuery(coordinates, types);
    const upstream = await fetch(OVERPASS_URL, {
      method: 'POST',
      body: `data=${encodeURIComponent(query)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const responseText = await upstream.text();
    return corsResponse(
      new Response(responseText, {
        status: upstream.status,
        headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
      }),
      upstream.status,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Errore nel proxy Overpass';
    return corsResponse(jsonResponse({ error: message }, 500), 500);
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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function corsResponse(response: Response | null, status = 200): Response {
  const headers = new Headers(response?.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');

  if (!response) {
    return new Response(null, { status, headers });
  }

  return new Response(response.body, {
    status: response.status,
    headers,
  });
}