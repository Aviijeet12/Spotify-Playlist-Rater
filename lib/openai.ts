import OpenAI from "openai"
import type { MoodRating, OccasionRating } from "@/lib/types"

interface PlaylistInsightsInput {
  playlistName: string
  description: string
  genres: string[]
  artists: Array<{ id: string; name: string; genres: string[]; followerCount: number }>
  tracks: Array<{ title: string; artists: string }>
}

interface PlaylistInsightsResult {
  overallRating?: number
  moodRatings?: MoodRating[]
  occasionRatings?: OccasionRating[]
  artistBios?: Record<string, string>
}

const client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null
const OPENAI_TIMEOUT_MS = 8000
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
      temperature: 0.6,
      input: [
        {
          role: "system",
          content:
            "You are Playlist Pulse, an AI music analyst. Respond with strict JSON that includes overallRating (0-10, one decimal), moodRatings (array of 5 unique moods with emoji + rating 0-10), occasionRatings (array of 5 use-cases with rating 0-10) and artistBios (object keyed by artist id with 1-2 sentence bios).",
        },
        {
          role: "user",
            content: `Playlist info: ${JSON.stringify(condensedInput)}`,
        },
      ],
      }),
      OPENAI_TIMEOUT_MS,
    )

    const raw = extractResponseText(response)
    if (!raw) {
      return {}
    }

    const parsed = JSON.parse(raw) as PlaylistInsightsResult
    const result = {
      overallRating: sanitizeRating(parsed.overallRating),
      moodRatings: sanitizeMoodRatings(parsed.moodRatings),
      occasionRatings: sanitizeOccasionRatings(parsed.occasionRatings),
      artistBios: parsed.artistBios && typeof parsed.artistBios === "object" ? parsed.artistBios : undefined,
    }
    insightsCache.set(cacheKey, { result, expiresAt: Date.now() + INSIGHTS_CACHE_TTL_MS })
    return cloneInsights(result)
  } catch (error) {
    console.error("generatePlaylistInsights error", error)
    return {}
  }
}

function extractResponseText(response: any): string {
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
