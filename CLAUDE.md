# CLAUDE.md — Swiss Cycle Routes

> Leggi questo file ogni volta che inizi una nuova sessione su questo progetto.
> Contiene tutto quello che serve per capire il codice senza doverlo rileggere da capo.

---

## 1. Nome e scopo

**Swiss Cycle Routes** (aka *Veloland Svizzera*) è una web app open-source per la pianificazione di cicloescursioni in Svizzera.

L'utente può:
- Cercare o cliccare sulla mappa per scegliere partenza e arrivo
- Calcolare un percorso ciclistico (profilo mountain bike) via OpenRouteService
- Vedere statistiche: distanza, durata, dislivello +/−
- Esplorare un grafico del profilo altimetrico interattivo
- Visualizzare POI lungo il percorso: aree picnic, bike hotel, punti panoramici
- Filtrare i POI con switch toggle
- Rivivere percorsi recenti (salvati in localStorage)

---

## 2. Stack tecnico

| Categoria | Libreria / Tool | Versione |
|-----------|-----------------|----------|
| Framework UI | React | ^18.3.1 |
| Linguaggio | TypeScript | ^5.8.3 |
| Build tool | Vite + plugin-react-swc | ^5.4.19 |
| Routing SPA | react-router-dom v6 | ^6.30.1 |
| Mappa | Leaflet + react-leaflet | 1.9.4 / 4.2.1 |
| Routing API | OpenRouteService REST | v2 |
| POI API | Overpass API (OpenStreetMap) | — |
| Geocoding | Nominatim (OSM) | — |
| Charts | Recharts | ^2.15.4 |
| Data fetching | @tanstack/react-query | ^5.83.0 |
| UI components | Radix UI + shadcn/ui | vari |
| Styling | Tailwind CSS | ^3.4.17 |
| Utility CSS | clsx + tailwind-merge | — |
| Form | react-hook-form + zod | — |
| Toast | Sonner | ^1.7.4 |
| Font | Inter (Google Fonts) | — |
| Test (unit) | Vitest + @testing-library/react | ^3.2.4 |
| Test (e2e) | Playwright | ^1.57.0 |
| Deploy | Docker + Nginx (alpine) | — |

**Alias path**: `@/` → `src/` (configurato in vite.config.ts e tsconfig)

---

## 3. Struttura cartelle

```
swiss-cycle-routes/
├── src/
│   ├── main.tsx                 # Entry point React 18 — monta <App /> nel #root
│   ├── App.tsx                  # Router SPA: / → Index, * → NotFound; wrappa QueryClient, TooltipProvider, Toaster
│   ├── App.css                  # CSS legacy boilerplate (logo animation) — NON usato
│   ├── index.css                # Tailwind directives + CSS custom properties tema + overrides Leaflet
│   ├── vite-env.d.ts            # Tipi Vite: import.meta.env.VITE_ORS_API_KEY + window.__ENV__
│   │
│   ├── pages/
│   │   ├── Index.tsx            # Layout principale: flex h-screen con RouteSidebar + CycleMap
│   │   └── NotFound.tsx         # Pagina 404
│   │
│   ├── components/
│   │   ├── CycleMap.tsx         # Mappa Leaflet (vedi §8 per dettagli critici)
│   │   ├── RouteSidebar.tsx     # Sidebar 380px con ricerca, stats, grafico, filtri POI
│   │   ├── ElevationChart.tsx   # Recharts AreaChart del profilo altimetrico
│   │   ├── NavLink.tsx          # Wrapper react-router NavLink con activeClassName — attualmente non usato
│   │   └── ui/                  # 45+ componenti shadcn/ui — boilerplate Radix, NON modificare
│   │
│   ├── hooks/
│   │   ├── useRouteStore.ts     # Hook centrale di state management (vedi §5)
│   │   ├── use-mobile.tsx       # Breakpoint 768px con matchMedia
│   │   └── use-toast.ts         # Sistema toast ridotto (max 1 toast attivo)
│   │
│   ├── lib/
│   │   ├── types.ts             # Interfaccia RoutePoint
│   │   ├── utils.ts             # cn() — merge classi Tailwind
│   │   ├── ors.ts               # Client OpenRouteService (vedi §8)
│   │   ├── overpass.ts          # Client Overpass API per POI (vedi §8)
│   │   └── geocode.ts           # Geocoding Nominatim (solo Svizzera)
│   │
│   └── test/
│       ├── example.test.ts      # Test placeholder Vitest
│       └── setup.ts             # Polyfill window.matchMedia per jsdom
│
├── .env                         # Chiave ORS reale (NON committare)
├── .env.example                 # Template: VITE_ORS_API_KEY=
├── vite.config.ts               # Proxy /api/overpass → overpass-api.de (dev only)
├── tailwind.config.ts           # Colori swiss-red/green/blue, animazioni fade-up/slide-in-left
├── tsconfig.app.json            # Config TS principale con alias @
├── vitest.config.ts             # Test con jsdom, alias @
├── Dockerfile                   # Multi-stage: Node 20 build → nginx:stable-alpine serve
├── docker-compose.yml           # Servizi: app (prod, port 80) + dev (port 5173)
└── docker-entrypoint.sh         # Inietta window.__ENV__ in env.js prima di avviare nginx
```

---

## 4. Interfacce TypeScript importanti

### `RoutePoint` — src/lib/types.ts
```typescript
interface RoutePoint {
  lat: number;
  lng: number;
  label: string;  // testo leggibile (es. "Berna, Svizzera" o "46.9480, 7.4474")
}
```

### `ORSRoute` — src/lib/ors.ts
```typescript
interface ORSRoute {
  coordinates: [number, number][];              // [lat, lng] — formato Leaflet
  distance: number;                             // metri
  duration: number;                             // secondi
  ascent: number;                               // metri di salita
  descent: number;                              // metri di discesa
  elevationProfile: { distance: number; elevation: number }[];  // distance in metri
}
```

### `POI` — src/lib/overpass.ts
```typescript
interface POI {
  id: number;
  type: 'picnic' | 'hotel' | 'viewpoint';
  name: string;
  lat: number;
  lng: number;
}
```

### `GeoResult` — src/lib/geocode.ts
```typescript
interface GeoResult {
  display_name: string;
  lat: number;
  lon: number;   // ATTENZIONE: lon, non lng
}
```

### `RouteStore` — src/hooks/useRouteStore.ts
```typescript
interface RouteStore {
  route: ORSRoute | null;
  pois: POI[];
  visiblePOIs: Set<string>;         // valori: 'picnic' | 'hotel' | 'viewpoint'
  startPoint: RoutePoint | null;
  endPoint: RoutePoint | null;
  setRoute: (route: ORSRoute | null) => void;
  setPois: (pois: POI[]) => void;
  setStartPoint: (point: RoutePoint | null) => void;
  setEndPoint: (point: RoutePoint | null) => void;
  togglePOI: (type: string) => void;
  handleMapClick: (latlng: { lat: number; lng: number }) => void;
}
```

### Props `RouteSidebar` — src/components/RouteSidebar.tsx
```typescript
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
```

### Props `CycleMap` — src/components/CycleMap.tsx
```typescript
interface Props {
  route: ORSRoute | null;
  pois: POI[];
  visiblePOIs: Set<string>;
  startPoint: RoutePoint | null;
  endPoint: RoutePoint | null;
  onMapClick: (latlng: { lat: number; lng: number }) => void;
}
```

### `RecentRoute` — src/components/RouteSidebar.tsx (locale)
```typescript
interface RecentRoute {
  startPoint: RoutePoint;
  endPoint: RoutePoint;
}
```

---

## 5. Cosa è già implementato

- **Ricerca luoghi**: Nominatim con debounce 400ms, filtrata a `countrycodes=ch`, dropdown autocomplete
- **Click sulla mappa**: primo click → start, secondo → end, terzo → ricomincia (start nuovo, end null)
- **Calcolo percorso**: POST a ORS `/v2/directions/cycling-mountain` con elevation=true
- **Decode polyline**: implementato manualmente (3 dimensioni: lat, lng, alt in centesimi)
- **Profilo altimetrico**: calcolato con distanza cumulativa Haversine, visualizzato con Recharts AreaChart
- **POI**: query Overpass API lungo 20 punti campionati dal percorso, raggio 2km, deduplicati per coordinate arrotondate a 4 decimali
- **Filtri POI**: tre Switch toggle che aggiornano `visiblePOIs` (Set) — i marker sulla mappa reagiscono in tempo reale
- **Statistiche**: distanza (km), durata (h/m), dislivello +/−
- **Percorsi recenti**: salvati in localStorage (`swiss-cycle-recent-routes`), massimo 5, clic per caricare
- **Icone marker custom**: `L.divIcon` con SVG inline (cerchi colorati con emoji/lettere)
- **Fit automatico bounds**: componente `FitBounds` dentro react-leaflet che usa `useMap`
- **Tile layer CyclOSM**: mappa ottimizzata per biciclette di OpenStreetMap France
- **Docker**: build multi-stage Node→Nginx; runtime key injection via `window.__ENV__`
- **Proxy Overpass**: in dev, vite proxia `/api/overpass` → `https://overpass-api.de/api/interpreter`

---

## 6. Cosa NON va mai modificato e perché

### `src/components/ui/` — I 45 file shadcn/ui
Sono generati da shadcn/ui e dipendono da convenzioni specifiche di Radix UI + CVA.
Modificarli romperebbe gli aggiornamenti futuri e introdurrebbe inconsistenze.
Se serve un componente nuovo, crearlo in `src/components/`, non in `ui/`.

### `src/lib/utils.ts` — La funzione `cn()`
È il punto centrale di merge classi Tailwind. Non cambiare l'implementazione con `clsx + twMerge`.
Tutti i componenti ui/ la usano.

### `decodePolyline()` in `src/lib/ors.ts`
L'algoritmo decodifica il formato proprietario ORS (polyline5 con terza dimensione altitudine in centesimi).
NON è il polyline standard Google/OSRM. Non sostituirlo con librerie esterne senza verificare il formato ORS.

### Coordinata convention in `src/lib/ors.ts`
ORS accetta coordinate come `[lng, lat]` (GeoJSON), ma Leaflet usa `[lat, lng]`.
La conversione avviene alla riga `coordinates: coords.map(c => [c[0], c[1]])` dove `decodePolyline` restituisce `[lat, lng, alt]`.
Non invertire mai questo mapping.

### `startPointRef` / `endPointRef` in `useRouteStore.ts`
Sono ref paralleli agli state per evitare stale closure in `handleMapClick`.
NON rimuoverli o semplificarli con solo useState — `handleMapClick` è un callback stabile che non
viene ricreato ma deve leggere i valori aggiornati.

### `window.__ENV__` in `src/vite-env.d.ts` e `src/lib/ors.ts`
È il meccanismo di runtime key injection per Docker. `docker-entrypoint.sh` scrive `env.js` con la
chiave prima di avviare nginx. `getOrsApiKey()` controlla prima `window.__ENV__` poi `import.meta.env`.
Non rimuovere questo dual-check o la chiave non funzionerà in produzione Docker.

### Proxy `/api/overpass` in `vite.config.ts`
Overpass API non ha CORS abilitato. Il proxy vite è l'unico modo per chiamarla in dev.
In `src/lib/overpass.ts` l'URL è hardcoded a `/api/overpass` — non cambiarlo in un URL diretto.
**Nota**: in produzione Docker manca la configurazione nginx per questo proxy (known issue).

---

## 7. Variabili d'ambiente

| Variabile | Dove si usa | Obbligatoria |
|-----------|-------------|--------------|
| `VITE_ORS_API_KEY` | `src/lib/ors.ts` via `getOrsApiKey()` | Sì |

### Come funziona la chiave ORS

**In sviluppo (`npm run dev`)**: Vite legge `.env` e inietta `import.meta.env.VITE_ORS_API_KEY` a build time.

**In produzione Docker**: La chiave non è nel bundle (sicurezza). `docker-entrypoint.sh` scrive:
```js
window.__ENV__ = { VITE_ORS_API_KEY: "..." };
```
in `/usr/share/nginx/html/env.js` al runtime. `getOrsApiKey()` lo legge da `window.__ENV__`.
Assicurarsi che `index.html` carichi `env.js` prima del bundle JS.

**Registrazione**: chiave gratuita su https://openrouteservice.org/dev/#/signup

---

## 8. Regole specifiche del progetto

### Leaflet con React

- Leaflet non è React-aware. `MapContainer` deve avere `height` esplicita — qui via `className="h-full w-full"`.
- Le icone di default Leaflet sono rotte con Vite. Il fix è già in `CycleMap.tsx:14`:
  ```typescript
  L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });
  ```
  Non rimuoverlo.
- Componenti che usano `useMap()` (es. `FitBounds`, `ClickHandler`) devono essere figli di `MapContainer`.
  Non usare `useMap()` fuori da questo contesto.
- I marker POI usano `L.divIcon` con HTML inline. Aggiungere nuovi tipi di icona seguendo il pattern
  `createSvgIcon(color, symbol)` già definito in `CycleMap.tsx`.
- `MapContainer` non si smonta/rimonta: le props `center` e `zoom` sono iniziali, non reattive.
  Per centrare sulla rotta usa `FitBounds`.

### OpenRouteService (ORS)

- Endpoint: `POST https://api.openrouteservice.org/v2/directions/cycling-mountain`
- Formato input: `{ coordinates: [[lng, lat], [lng, lat]], elevation: true, instructions: false }`
- Formato output geometry: polyline encoded ORS con altitudine (NON Google polyline standard)
- La risposta è in `data.routes[0]`, non in `data.features[0]` (non è GeoJSON)
- Ascent/descent in `route.summary.ascent` / `route.summary.descent`
- Rate limit gratuito: 40 req/min, 500 req/giorno

### Overpass API

- URL base (via proxy): `/api/overpass` → vite proxia a `https://overpass-api.de/api/interpreter`
- Formato query: OverpassQL con `[out:json][timeout:25]`
- `out center 200` restituisce max 200 elementi con centroid per way/relation
- Le way/relation hanno `el.center.lat` / `el.center.lon` invece di `el.lat` / `el.lon`
- Il parametro `(around:N,lat1,lon1,lat2,lon2,...)` accetta punti multipli con OR logic
- Il campionamento a 20 punti (`sampleRoute`) è un compromesso performance/copertura

### Nominatim

- Header `User-Agent` obbligatorio per policy Nominatim: già impostato a `SwissCycloTourMVP/1.0`
- `countrycodes=ch` limita i risultati alla Svizzera
- La risposta usa `lon` (non `lng`) — attenzione nella conversione a `RoutePoint`

### Tailwind / tema

- I colori swiss sono token custom: `swiss-red`, `swiss-green`, `swiss-blue`
- La palette è definita in `src/index.css` come CSS custom properties HSL
- `--primary` = rosso svizzero (usato per bottoni, ring, accenti)
- `--accent` = verde svizzero (usato per start marker, grafico elevazione)
- Animazioni disponibili: `animate-fade-up`, `animate-slide-in-left`
- Font: Inter caricato da Google Fonts

### State management

- Non c'è Redux/Zustand. Lo stato vive in `useRouteStore` (hook custom in `Index.tsx`)
- Il pattern è: `Index.tsx` chiama `useRouteStore`, poi passa props esplicite a `CycleMap` e `RouteSidebar`
- Non aggiungere stato globale — passare props o estendere `useRouteStore`

### localStorage

- Chiave: `swiss-cycle-recent-routes`
- Formato: `RecentRoute[]` (max 5 elementi)
- Deduplicazione per `startPoint.label + endPoint.label`

### Coordinate convention (CRITICO)

| Contesto | Formato |
|----------|---------|
| ORS input | `[lng, lat]` |
| ORS output / Leaflet | `[lat, lng]` |
| `RoutePoint` | `{ lat, lng }` |
| `GeoResult` Nominatim | `{ lat, lon }` ← usa `lon` non `lng` |
| Overpass node | `{ lat, lon }` |
| Overpass way/relation | `{ center: { lat, lon } }` |

---

## 9. Comandi utili

```bash
npm run dev        # Avvia dev server su :8080
npm run build      # Build produzione in /dist
npm run preview    # Anteprima build produzione
npm run test       # Vitest (run once)
npm run test:watch # Vitest (watch mode)
npm run lint       # ESLint

# Docker
docker compose up app   # Serve produzione su :80
docker compose up dev   # Dev server su :5173
```

---

## 10. Known issues / cose da sapere

1. **Proxy Overpass in produzione**: `vite.config.ts` proxia `/api/overpass` ma Nginx non ha questa
   configurazione. In Docker i POI non funzioneranno a meno di aggiungere un proxy nginx o usare
   un backend intermedio.

2. **`NavLink.tsx`** è definito ma non usato (nessuna navbar nell'app). Non eliminarlo — potrebbe
   servire se si aggiunge navigazione.

3. **45 componenti UI non usati** in `src/components/ui/`: sono scaffolding del template Lovable/shadcn.
   Non serve eliminarli ma non aggiungere logica business dentro di loro.

4. **`App.css`**: contiene stili legacy di animazione logo. Non viene importato da nessun componente attivo.

5. **`@tanstack/react-query`** è installato e configurato in `App.tsx` ma non viene usato da nessun
   componente (tutte le fetch sono vanilla fetch con useState/useCallback). È disponibile per uso futuro.
