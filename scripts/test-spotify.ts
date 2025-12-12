import { config } from "dotenv"

config({ path: ".env.local" })

async function main() {
  const clientId = process.env.SPOTIFY_CLIENT_ID
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Missing env vars")
  }

  const params = new URLSearchParams()
  params.set("grant_type", "client_credentials")

  const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  })

  console.log("token status", tokenResponse.status)
  const tokenData = await tokenResponse.json()
  console.log(tokenData)

  const playlistId = "37i9dQZF1DXcBWIGoYBM5M"
  const playlistResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}?market=US`, {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
    },
  })

  console.log("playlist status", playlistResponse.status)
  const playlistText = await playlistResponse.text()
  console.log(playlistText)
}

void main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
