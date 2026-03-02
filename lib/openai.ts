import OpenAI from "openai"
import type { MoodRating, OccasionRating, GenreRating, SimilarPlaylist } from "@/lib/types"

interface PlaylistInsightsInput {
  playlistName: string
  description: string
  genres: string[]
  artists: Array<{ id: string; name: string; genres: string[]; followerCount: number }>
  tracks: Array<{ title: string; artists: string }>
}

interface PlaylistInsightsResult {
  overallRating?: number
  genreRatings?: GenreRating[]
  moodRatings?: MoodRating[]
  occasionRatings?: OccasionRating[]
  artistBios?: Record<string, string>
  similarPlaylists?: SimilarPlaylist[]
}

const client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null
const OPENAI_TIMEOUT_MS = 25000
const INSIGHTS_CACHE_TTL_MS = 1000 * 60 * 10
const insightsCache = new Map<string, { expiresAt: number; result: PlaylistInsightsResult }>()

export async function generatePlaylistInsights(input: PlaylistInsightsInput): Promise<PlaylistInsightsResult> {
  if (!client) {
    return {}
  }

  const condensedInput = condenseInput(input)
  const cacheKey = buildInsightsCacheKey(condensedInput)
  const cached = insightsCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) {
    return cloneInsights(cached.result)
  }

  try {
    const response = await withTimeout(
      client.responses.create({
      model: "gpt-4.1-mini",
      temperature: 0.7,
      input: [
        {
          role: "system",
          content: `You are Playlist Pulse, an expert AI music analyst. Analyze the given Spotify playlist data and return a STRICT JSON response with ALL of the following fields. Every value must be unique, creative, and specifically tailored to this playlist. Do NOT use generic or static values.

Required JSON schema:
{
  "overallRating": <number 0-10 with one decimal, your honest assessment of the playlist quality>,
  "genreRatings": [<exactly 5 objects: { "genre": "<genre name>", "rating": <0-10 one decimal>, "color": "<hex color>" }>],
  "moodRatings": [<exactly 5 objects: { "mood": "<creative mood name>", "emoji": "<single emoji>", "rating": <0-10 one decimal> }>],
  "occasionRatings": [<exactly 5 objects: { "occasion": "<use-case name>", "rating": <0-10 one decimal> }>],
  "artistBios": { "<artist_id>": "<1-2 sentence bio specific to this artist>" },
  "similarPlaylists": [<exactly 5 objects: { "name": "<real or realistic Spotify playlist name>", "description": "<1 sentence describing the playlist>", "reason": "<why it matches the user's taste>" }>]
}

Rules:
- genreRatings: Pick the top 5 genres most relevant to this playlist. Use vibrant hex colors like #ff6b9d, #00d4ff, #ffd93d, #c44cff, #6bff8c or similar.
- moodRatings: Create 5 unique, evocative mood names (e.g., "Golden Hour Bliss", "Electric Midnight"). Each must have a distinct emoji.
- occasionRatings: Rate the playlist for 5 specific real-life occasions/scenarios.
- artistBios: Write a short, personalized bio for each artist provided.
- similarPlaylists: Suggest 5 real or realistic Spotify playlists that share similar taste, mood, or genre. These should be playlists someone could actually search for and find on Spotify. Include well-known editorial playlists, viral playlists, or playlists by popular curators. The name should be specific enough to search for.
- All ratings must be honest and varied - do not make everything high or everything the same.`,
        },
        {
          role: "user",
            content: `Analyze this playlist: ${JSON.stringify(condensedInput)}`,
        },
      ],
      }),
      OPENAI_TIMEOUT_MS,
    )

    const raw = extractResponseText(response)
    if (!raw) {
      return {}
    }

    const jsonStr = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim()
    const parsed = JSON.parse(jsonStr) as PlaylistInsightsResult
    const result = {
      overallRating: sanitizeRating(parsed.overallRating),
      genreRatings: sanitizeGenreRatings(parsed.genreRatings),
      moodRatings: sanitizeMoodRatings(parsed.moodRatings),
      occasionRatings: sanitizeOccasionRatings(parsed.occasionRatings),
      artistBios: parsed.artistBios && typeof parsed.artistBios === "object" ? parsed.artistBios : undefined,
      similarPlaylists: sanitizeSimilarPlaylists(parsed.similarPlaylists),
    }
    insightsCache.set(cacheKey, { result, expiresAt: Date.now() + INSIGHTS_CACHE_TTL_MS })
    return cloneInsights(result)
  } catch (error) {
    console.error("generatePlaylistInsights error", error)
    return {}
  }
}

function extractResponseText(response: any): string {
  // Responses API returns output_text as a string
  if (typeof response.output_text === "string" && response.output_text.length > 0) {
    return response.output_text
  }

  if (Array.isArray(response.output_text) && response.output_text.length > 0) {
    return response.output_text.join("\n")
  }

  const firstItem = response.output?.[0]?.content?.[0]
  if (firstItem && typeof firstItem.text === "string") {
    return firstItem.text
  }

  return ""
}

function sanitizeRating(value?: number): number | undefined {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return undefined
  }
  return Number(Math.min(10, Math.max(0, value)).toFixed(1))
}

function sanitizeMoodRatings(ratings?: MoodRating[]): MoodRating[] | undefined {
  if (!Array.isArray(ratings)) {
    return undefined
  }

  return ratings
    .filter((item) => typeof item?.mood === "string" && typeof item?.rating === "number")
    .slice(0, 5)
    .map((item, index) => ({
      mood: item.mood,
      emoji: item.emoji || pickEmoji(index),
      rating: Number(Math.min(10, Math.max(0, item.rating)).toFixed(1)),
    }))
}

function sanitizeOccasionRatings(ratings?: OccasionRating[]): OccasionRating[] | undefined {
  if (!Array.isArray(ratings)) {
    return undefined
  }

  return ratings
    .filter((item) => typeof item?.occasion === "string" && typeof item?.rating === "number")
    .slice(0, 5)
    .map((item) => ({
      occasion: item.occasion,
      rating: Number(Math.min(10, Math.max(0, item.rating)).toFixed(1)),
    }))
}

function sanitizeGenreRatings(ratings?: GenreRating[]): GenreRating[] | undefined {
  const FALLBACK_COLORS = ["#ff6b9d", "#00d4ff", "#ffd93d", "#c44cff", "#6bff8c"]
  if (!Array.isArray(ratings)) {
    return undefined
  }

  return ratings
    .filter((item) => typeof item?.genre === "string" && typeof item?.rating === "number")
    .slice(0, 5)
    .map((item, index) => ({
      genre: item.genre,
      rating: Number(Math.min(10, Math.max(0, item.rating)).toFixed(1)),
      color: typeof item.color === "string" && item.color.startsWith("#") ? item.color : FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    }))
}

function sanitizeSimilarPlaylists(playlists?: SimilarPlaylist[]): SimilarPlaylist[] | undefined {
  if (!Array.isArray(playlists)) {
    return undefined
  }

  return playlists
    .filter((item) => typeof item?.name === "string" && typeof item?.description === "string")
    .slice(0, 5)
    .map((item) => ({
      name: item.name,
      description: item.description,
      reason: typeof item.reason === "string" ? item.reason : "Similar vibe and genre.",
      spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(item.name)}`,
    }))
}

function pickEmoji(index: number): string {
  const EMOJIS = ["😌", "⚡", "🌅", "🌧️", "💕"]
  return EMOJIS[index % EMOJIS.length]
}

function condenseInput(input: PlaylistInsightsInput): PlaylistInsightsInput {
  return {
    playlistName: input.playlistName,
    description: input.description,
    genres: input.genres.slice(0, 5),
    artists: input.artists.slice(0, 4).map((artist) => ({
      id: artist.id,
      name: artist.name,
      genres: artist.genres.slice(0, 3),
      followerCount: artist.followerCount,
    })),
    tracks: input.tracks.slice(0, 5),
  }
}

function buildInsightsCacheKey(input: PlaylistInsightsInput): string {
  return JSON.stringify({
    playlistName: input.playlistName,
    description: input.description,
    genres: input.genres,
    artistIds: input.artists.map((artist) => artist.id),
    tracks: input.tracks.map((track) => `${track.title}-${track.artists}`),
  })
}

function cloneInsights(result: PlaylistInsightsResult): PlaylistInsightsResult {
  return JSON.parse(JSON.stringify(result)) as PlaylistInsightsResult
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`OpenAI request timed out after ${timeoutMs}ms`)), timeoutMs)
    }),
  ])
}
