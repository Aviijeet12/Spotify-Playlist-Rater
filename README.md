# Spotify Playlist Rater

A Next.js 16 (App Router) experience that lets anyone paste a Spotify playlist URL and instantly get AI-powered insights: mood and occasion breakdowns, curator-quality commentary, and dynamic ratings. The backend combines the Spotify Web API, the public embed surface, and OpenAI's Responses API so even editorial playlists without API coverage can be analyzed—without asking users to log in.

## ⚡️ Feature Highlights

- **No-auth playlist lookup** – Accepts plain URLs or IDs; extracts data via client-credentials, then falls back to scraping the official Spotify embed when the API refuses a playlist (common for editorial or regional lists).
- **Dynamic genre/mood/occasion insights** – Generates mood analysis, "best for" occasions, artist bios, and overall rating by blending Spotify metrics with OpenAI responses plus heuristic scoring when AI is unavailable.
- **Resilient data ingestion** – Handles pagination, multi-artist lookups, thumbnail fetching, and per-request caching (5-minute in-memory cache) to keep /api/analyze fast.
- **Graceful failure UX** – Custom `PlaylistUnavailableError` surfaces 404s/privates as user-friendly 404 responses so the UI can explain what happened.
- **Diagnostics tooling** – `scripts/debug-analyze.ts` and `scripts/test-spotify.ts` make it trivial to reproduce backend behavior outside the UI.
- **Modern UI kit** – Animated cards, charts, and components (port of shadcn/ui) tuned for playlists, with responsive layout and thematic gradients.

## 🧠 Architecture & Data Flow

```text
User Input -> app/api/analyze -> lib/spotify.fetchPlaylistData
                               -> Spotify Web API (client credentials)
                               -> (fallback) Spotify Embed HTML + oEmbed
                               -> lib/openai.generatePlaylistInsights
                               -> heuristic rating engine (deriveMoodRatings, deriveOccasionRatings, calculateOverallRating)
                               -> JSON playlist payload -> React client components
```

1. **Playlist ingestion** (`lib/spotify.ts`)
   - Parses playlist ID and fetches via Web API.
   - If Spotify returns 404, fetches the public embed document, parses `__NEXT_DATA__`, and enriches tracks/artists via the Web API where possible.
   - Builds structured `PlaylistData` (artists, genre stats, top songs, durations, etc.).
   - Applies heuristic engines to compute mood, occasion, and overall ratings even without OpenAI.
   - Caches the final payload for 5 minutes to prevent duplicate Spotify/API calls during bursts.

2. **AI enrichment** (`lib/openai.ts`)
   - Condenses playlist metadata (top artists, tracks, genres) and calls `gpt-4.1-mini` via the Responses API.
   - Adds overall rating, mood/occasion adjustments, and artist bios when the model responds before the 8s timeout.
   - Caches AI responses for 10 minutes keyed off playlist signature, so repeated analyses feel instant.

3. **API route** (`app/api/analyze/route.ts`)
   - Validates requests, orchestrates `fetchPlaylistData`, merges AI results, and returns JSON.
   - Translates custom errors into 4xx responses for the UI.

4. **Frontend** (`components/*`)
   - Uses client components for animated charts and sections (mood, occasions, top songs, artists, hero metrics).
   - All ratings come from backend data; no static placeholders remain.

## 🛠️ Getting Started

### Prerequisites

- Node.js 20+
- pnpm 8+
- Spotify Developer app (client credentials)
- OpenAI API key (Responses API access)

### Installation

```bash
pnpm install
```

### Environment Variables

Create `.env.local` in the project root:

```ini
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
OPENAI_API_KEY=sk-...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> Tip: The app reads `.env.local` via `dotenvx` in scripts and Next.js in dev/prod.

### Available Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run Next.js dev server with Turbopack. |
| `pnpm build` | Production build (app router + API). |
| `pnpm start` | Start the compiled production server. |
| `npx tsx scripts/debug-analyze.ts <playlistId>` | Run a playlist analysis from the CLI and print results. |
| `npx tsx scripts/test-spotify.ts <playlistId>` | Call Spotify endpoints directly to debug API responses. |

### Running Locally

1. Install dependencies and set env variables.
2. `pnpm dev` – visit http://localhost:3000.
3. Paste any Spotify playlist URL/URI/ID.
4. If the playlist is public, you should see dynamic ratings within a few seconds. Private or geo-locked lists return a clear 404 error with guidance.

## 🚀 Deployment

1. Build: `pnpm build`
2. Provide the same env vars on your hosting platform (Vercel, AWS, etc.).
3. Run `pnpm start` (Next.js standalone output). The API route depends on long-lived env vars for Spotify/OpenAI.

## 🧩 Notable Implementation Details

- **Caching layers**: Spotify playlist data (`playlistCache`) and OpenAI insight cache keep the app responsive even with repeated user requests.
- **Timeout handling**: OpenAI calls are wrapped with an 8s timeout so the API never blocks the UI; heuristics fill gaps when AI is slow or rate-limited.
- **Error taxonomy**: Custom error classes ensure the API only returns 500s for unexpected failures; known issues (private playlists) map to 404.
- **Embed enrichment**: Even when only the public embed is available, the code fetches extra artist/track metadata via oEmbed + batch APIs for better charts.

## 📂 Project Structure

```
app/                 # Next.js App Router entrypoints (layout, page, API route)
components/          # UI building blocks (hero, results sections, shadcn-derived components)
lib/                 # Spotify + OpenAI helpers, shared types and utils
scripts/             # Diagnostic TS scripts (debug-analyze, test-spotify, fetch playlist pages)
public/              # Static assets and placeholder imagery
styles/              # Global Tailwind/base styles
```

## 🧪 Future Ideas

- Persist playlist analyses (Supabase/Redis) for history and trending stats.
- Add UI copy that better explains why specific playlists fail (e.g., private or region locked).
- Offer shareable report links with pre-rendered summaries.
- Expose more Spotify metrics (danceability, energy) when available.

## 🙌 Credits

- **Spotify Web API** & public embed surface.
- **OpenAI** Responses API for natural-language insights.
- **shadcn/ui** component patterns for polished UI interactions.

Feel free to open issues or PRs on [GitHub](https://github.com/Aviijeet12/Spotify-Playlist-Rater) if you have ideas or run into problems!
