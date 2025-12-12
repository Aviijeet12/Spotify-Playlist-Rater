import { config } from "dotenv"
import { fetchPlaylistData } from "@/lib/spotify"

config({ path: ".env.local" })

async function main() {
  const playlistId = process.argv[2] ?? "37i9dQZF1DXcBWIGoYBM5M"

  try {
    const data = await fetchPlaylistData(playlistId)
    console.log("Fetched playlist:", {
      name: data.name,
      totalTracks: data.totalTracks,
      topSongCount: data.topSongs.length,
    })
  } catch (error) {
    console.error("debug-analyze error", error)
    process.exitCode = 1
  }
}

void main()
