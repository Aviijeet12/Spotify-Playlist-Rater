import { NextResponse } from "next/server"
import { z } from "zod"
import { extractPlaylistId, fetchPlaylistData, PlaylistUnavailableError, searchSimilarPlaylists } from "@/lib/spotify"
import { generatePlaylistInsights } from "@/lib/openai"
import { getCachedResult, setCachedResult } from "@/lib/redis"
import type { PlaylistData } from "@/lib/types"

const requestSchema = z.object({
  playlistUrl: z.string().min(5, "Please paste a valid Spotify playlist link."),
})

const REDIS_CACHE_TTL = 60 * 30 // 30 minutes

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { playlistUrl } = requestSchema.parse(body)
    const playlistId = extractPlaylistId(playlistUrl)

    if (!playlistId) {
      return NextResponse.json({ error: "We could not parse that playlist URL." }, { status: 400 })
    }

    // Check Redis cache first
    const cacheKey = `playlist:${playlistId}`
    const cachedData = await getCachedResult<PlaylistData>(cacheKey)
    if (cachedData) {
      return NextResponse.json(cachedData)
    }

    const playlistData = await fetchPlaylistData(playlistId)
    const insights = await generatePlaylistInsights({
      playlistName: playlistData.name,
      description: playlistData.description,
      genres: playlistData.genreRatings.map((genre) => genre.genre),
      artists: playlistData.artists.map((artist) => ({
        id: artist.id,
        name: artist.name,
        genres: artist.genres,
        followerCount: artist.followerCount,
      })),
      tracks: playlistData.topSongs.map((song) => ({ title: song.name, artists: song.artist })),
    })

    // Override ALL computed values with LLM-generated ones
    if (typeof insights.overallRating === "number") {
      playlistData.overallRating = insights.overallRating
    }
    if (insights.genreRatings?.length) {
      playlistData.genreRatings = insights.genreRatings
    }
    if (insights.moodRatings?.length) {
      playlistData.moodRatings = insights.moodRatings
    }
    if (insights.occasionRatings?.length) {
      playlistData.occasionRatings = insights.occasionRatings
    }
    if (insights.artistBios) {
      playlistData.artists = playlistData.artists.map((artist) => ({
        ...artist,
        bio: insights.artistBios?.[artist.id] ?? artist.bio,
      }))
    }
    if (insights.similarPlaylists?.length) {
      playlistData.similarPlaylists = insights.similarPlaylists
    } else {
      // Fallback: use Spotify Search API to find similar playlists
      const genres = playlistData.genreRatings.map((g) => g.genre)
      const artistNames = playlistData.artists.map((a) => a.name)
      playlistData.similarPlaylists = await searchSimilarPlaylists(genres, artistNames, playlistData.name)
    }

    // Cache the final result in Redis
    await setCachedResult(cacheKey, playlistData, REDIS_CACHE_TTL)

    return NextResponse.json(playlistData)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 400 })
    }

    if (error instanceof PlaylistUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }

    console.error("/api/analyze error", error)
    const message = error instanceof Error ? error.message : "Unable to analyze playlist."

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
