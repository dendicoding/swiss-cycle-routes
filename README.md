# Veloland Svizzera 🚴

Plan your next Swiss cycling adventure. Find the best bike routes, discover hidden cafes and viewpoints, and never wonder how steep that hill really is.

## What Is This?

Veloland is your personal cycling companion for Switzerland. Got a weekend and want to explore by bike? Just pick a start and end point—search by name or click directly on the map—and we'll map out a scenic, bike-friendly route for you. Along the way, you'll discover picnic spots, bike-friendly hotels, and gorgeous viewpoints, all with an elevation profile so you know what to expect.

No complicated planning. No subscription. Just open data made simple.

## How to Use It

**The Easy Way (Search)**
1. Type a starting city (like "Berna")
2. Pick from the suggestions
3. Do the same for your destination
4. Hit "Calcola Percorso" and we'll find you a route

**The Direct Way (Click)**
1. Click anywhere on the map for your start point (you'll see a green "A")
2. Click again for your end point (red "B")
3. Hit "Calcola Percorso"

Either way works. Mix and match if you want.

## What You'll See

Once you plan a route:
- **Distance & Time** — How far and how long it might take
- **Elevation** — How much climbing (and descending) you're doing
- **POIs** — Picnic areas, bike hotels, and scenic viewpoints nearby
- **The Map** — Your route highlighted, markers for everything interesting

Toggle the POI filters to hide categories you don't care about. Click any marker to learn more.

## Getting Started

### You Need
- Node.js 18 or newer (or install Bun—it's faster)
- A free OpenRouteService API key (takes 2 minutes to sign up)

### Quick Setup

**1. Download the project**
```bash
git clone <repository-url>
cd swiss-cycle-routes
```

**2. Install dependencies**
```bash
npm install
```

**3. Add your API key**
Copy `.env.example` to a new file called `.env`:
```bash
cp .env.example .env
```

Edit `.env` and add your key:
```
VITE_ORS_API_KEY=your_key_here
```

Get a free key in 30 seconds at [openrouteservice.org/dev](https://openrouteservice.org/dev/#/signup)

**4. Run it**
```bash
npm run dev
```

Open http://localhost:5173 in your browser and you're ready to plan.

## What Powers This

Under the hood, we're using some really good free stuff:
- **OpenRouteService** for smart cycling routes
- **OpenStreetMap** for all the map data
- **Nominatim** for location search
- **CyclOSM** for a cycling-friendly map style

No fancy premium services. No tracking. Just open data, freely shared.

## Commands

```bash
npm run dev          # Start building & experimenting
npm run build        # Create a production version
npm run preview      # Test the production build locally
npm run lint         # Check code quality
npm run test         # Run tests
```

## Tips & Tricks

**Click mode gets smart**
- After you click to set a start point, the next click sets your end point
- If both are set and you click again, it resets and you can start over
- No confusing mode switches—just click intuitively

**Long routes work best**
- Anything under 5 km might not find POIs (we sample points along the way)
- Try planning a route at least 10-20 km to see more interesting stops

**Filter what you want**
- Only want to see bike hotels? Turn off the other filters
- Only interested in viewpoints? Toggle everything else off

**Stuck?**
- Make sure your start and end points are both in Switzerland
- If routes fail, try points a bit further apart
- Check the browser console (F12 → Console) for error messages

## The Story Behind This

This is a Lovable project—built with open tools, open data, and a love for cycling in Switzerland. It's meant to take the friction out of route planning and help you discover the best rides.

All the data comes from the OpenStreetMap community, which means it only gets better as more people contribute.

## Want to Help?

Found a bug? Have an idea? Want to contribute? Pull requests are welcome. This is an open-source project—let's make it better together.

---

**Happy pedaling! 🚴‍♀️🚴‍♂️**

*Veloland Svizzera—Your Swiss cycling adventure starts here.*

## Docker

Build the production image:
```bash
docker compose build app
```

Run the production image:
```bash
docker run --env-file .env -p 80:80 swissbike:latest
```

For local development with live reload (uses the host Vite dev server):
```bash
docker compose run --service-ports dev
```

Or start the production compose service (builds image and serves with nginx):
```bash
docker compose up --build app
```

If you build with Docker, keep `VITE_ORS_API_KEY` in your local `.env`; Compose now loads it as a runtime environment variable, and the container writes `/usr/share/nginx/html/env.js` on startup. On Windows PowerShell, direct `docker build` still works normally, but `docker run` needs `--env-file .env`.

For direct `docker run`, pass `--env-file .env` so the container can generate `env.js` at startup.

## Supabase

To connect the app to Supabase, copy the new env values into `.env`:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

The database schema is in [supabase/schema.sql](supabase/schema.sql). It creates:

- `public.users` with `uuid`, `role`, `username`, `password_hash`, `birth_date`, `picture`, and `description`
- `public.paths` with `uuid`, `user_uuid`, `start_coordinate`, `end_coordinate`, `date`, `picnic`, `hotel`, and `landscape`

The frontend Supabase client is available in [src/lib/supabase.ts](src/lib/supabase.ts). It reads both build-time env values and the runtime `env.js` injection used by Docker.
