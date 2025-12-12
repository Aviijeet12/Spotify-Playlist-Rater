import { NextResponse } from "next/server"
import { z } from "zod"
import { extractPlaylistId, fetchPlaylistData, PlaylistUnavailableError } from "@/lib/spotify"
import { generatePlaylistInsights } from "@/lib/openai"

const requestSchema = z.object({
  playlistUrl: z.string().min(5, "Please paste a valid Spotify playlist link."),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { playlistUrl } = requestSchema.parse(body)
    const playlistId = extractPlaylistId(playlistUrl)

    if (!playlistId) {
      return NextResponse.json({ error: "We could not parse that playlist URL." }, { status: 400 })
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

    if (typeof insights.overallRating === "number") {
      playlistData.overallRating = insights.overallRating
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
