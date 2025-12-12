import { createWriteStream } from "node:fs"
import { config } from "dotenv"

config({ path: ".env.local" })

async function main() {
  const playlistId = "37i9dQZF1DXcBWIGoYBM5M"
  const response = await fetch(`https://open.spotify.com/playlist/${playlistId}`, {
    headers: {
      "Accept-Language": "en",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Safari/537.36",
    },
  })

  console.log("status", response.status)
  const text = await response.text()
  console.log("length", text.length)
  const stream = createWriteStream("playlist-page.html")
  stream.write(text)
  stream.end()
}

void main()
