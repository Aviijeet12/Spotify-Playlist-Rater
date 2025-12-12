import type { PlaylistData, GenreRating, MoodRating, OccasionRating } from "@/lib/types"
import {
  chunkArray,
  formatFollowers,
  formatPlaylistDuration,
  formatTrackDuration,
  titleCase,
} from "@/lib/utils"

const GENRE_COLORS = ["#ff6b9d", "#00d4ff", "#ffd93d", "#c44cff", "#6bff8c"]

const FALLBACK_MOODS: MoodRating[] = [
  { mood: "Chill", rating: 7.8, emoji: "😌" },
  { mood: "Focused", rating: 7.2, emoji: "🧠" },
  { mood: "Energetic", rating: 6.4, emoji: "⚡" },
  { mood: "Romantic", rating: 6.1, emoji: "💕" },
  { mood: "Melancholic", rating: 5.5, emoji: "🌙" },
]

const FALLBACK_OCCASIONS: OccasionRating[] = [
  { occasion: "Late Night Drive", rating: 8.1 },
  { occasion: "Deep Focus", rating: 7.4 },
  { occasion: "Dinner Party", rating: 6.8 },
  { occasion: "Morning Routine", rating: 6.1 },
  { occasion: "Workout", rating: 5.9 },
]

const DEFAULT_SPOTIFY_URL = "https://open.spotify.com"
const SPOTIFY_EMBED_BASE = "https://open.spotify.com/embed"
const SPOTIFY_OEMBED_URL = "https://open.spotify.com/oembed"
const MAX_TOP_SONGS = 6
const PLAYLIST_CACHE_TTL_MS = 1000 * 60 * 5
const EMBED_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
}

class SpotifyHttpError extends Error {
  constructor(
    public readonly endpoint: string,
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`Spotify request failed (${endpoint}) with status ${status}`)
    this.name = "SpotifyHttpError"
  }
}

export class PlaylistUnavailableError extends Error {
  constructor(message = "Spotify can't reach that playlist. It might be private, deleted, or unavailable in your region.") {
    super(message)
    this.name = "PlaylistUnavailableError"
  }
}

let cachedToken: { token: string; expiresAt: number } | null = null
const playlistCache = new Map<string, { expiresAt: number; data: PlaylistData }>()

function clonePlaylistData(data: PlaylistData): PlaylistData {
  return JSON.parse(JSON.stringify(data)) as PlaylistData
}

function getSpotifyCredentials() {
  const clientId = process.env.SPOTIFY_CLIENT_ID
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Missing Spotify credentials. Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in your env file.")
  }

  return { clientId, clientSecret }
}

async function getSpotifyAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token
  }

  const { clientId, clientSecret } = getSpotifyCredentials()
  const authString = Buffer.from(`${clientId}:${clientSecret}`).toString("base64")

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authString}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  })

  if (!response.ok) {
    const errorBody = await response.text()
    throw new Error(`Failed to get Spotify token: ${errorBody}`)
  }

  const data = (await response.json()) as { access_token: string; expires_in: number }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  }

  return data.access_token
}

async function fetchSpotify<T>(endpoint: string, token: string): Promise<T> {
  const response = await fetch(`https://api.spotify.com/v1/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })

  if (!response.ok) {
    const errorBody = await response.text()
    throw new SpotifyHttpError(endpoint, response.status, errorBody)
  }

  return (await response.json()) as T
}

async function fetchAllPlaylistTracks(
  initialPage: SpotifyApi.PlaylistTrackResponse,
  token: string,
): Promise<SpotifyApi.PlaylistTrackObject[]> {
  const tracks: SpotifyApi.PlaylistTrackObject[] = [...initialPage.items]
  let nextUrl = initialPage.next

  while (nextUrl) {
    const response = await fetch(nextUrl, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
    if (!response.ok) {
      break
    }
    const data = (await response.json()) as SpotifyApi.PlaylistTrackResponse
    tracks.push(...data.items)
    nextUrl = data.next

    if (tracks.length >= 100) {
      break
    }
  }

  return tracks
}

function isSpotifyTrack(
  item: SpotifyApi.PlaylistTrackObject,
): item is SpotifyApi.PlaylistTrackObject & { track: SpotifyApi.TrackObjectFull } {
  const track = item.track
  return Boolean(track && !item.is_local && track.type === "track" && (track as SpotifyApi.TrackObjectFull).id)
}

function buildGenreRatings(artists: SpotifyApi.ArtistObjectFull[]): GenreRating[] {
  const counts = new Map<string, number>()

  artists.forEach((artist) => {
    artist.genres?.forEach((genre) => {
      if (!genre) return
      counts.set(genre, (counts.get(genre) ?? 0) + 1)
    })
  })

  if (counts.size === 0) {
    return [
      { genre: "Pop", rating: 7.2, color: GENRE_COLORS[0] },
      { genre: "Indie", rating: 6.8, color: GENRE_COLORS[1] },
      { genre: "Electronic", rating: 6.4, color: GENRE_COLORS[2] },
    ]
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const max = sorted[0]?.[1] ?? 1

  return sorted.map(([genre, count], index) => ({
    genre: titleCase(genre),
    rating: Number((Math.min(10, (count / max) * 9 + 1)).toFixed(1)),
    color: GENRE_COLORS[index % GENRE_COLORS.length],
  }))
}

function fallbackBio(artist: SpotifyApi.ArtistObjectFull): string {
  const genreSnippet = artist.genres?.slice(0, 3).map(titleCase).join(", ")
  if (genreSnippet) {
    return `Blends ${genreSnippet} influences with a signature sound.`
  }
  return "Emerging artist with a growing global audience."
}

export function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim()

  if (/^[A-Za-z0-9]+$/.test(trimmed)) {
    return trimmed
  }

  const urlMatch = trimmed.match(/playlist\/([A-Za-z0-9]+)(?:\?|$)/)
  if (urlMatch?.[1]) {
    return urlMatch[1]
  }

  const uriMatch = trimmed.match(/spotify:playlist:([A-Za-z0-9]+)/)
  if (uriMatch?.[1]) {
    return uriMatch[1]
  }

  return null
}

async function fetchPlaylistDataViaApi(playlistId: string): Promise<PlaylistData> {
  const token = await getSpotifyAccessToken()
  const playlist = await fetchSpotify<SpotifyApi.SinglePlaylistResponse>(`playlists/${playlistId}`, token)
  const trackPage = await fetchSpotify<SpotifyApi.PlaylistTrackResponse>(`playlists/${playlistId}/tracks`, token)
  const tracks = await fetchAllPlaylistTracks(trackPage, token)
  const filteredTracks = tracks.filter(isSpotifyTrack)

  const uniqueArtistIds = Array.from(
    new Set(
      filteredTracks
        .flatMap((item) => item.track.artists?.map((artist) => artist.id))
        .filter((id): id is string => Boolean(id)),
    ),
  ).slice(0, 40)

  const artistChunks = chunkArray(uniqueArtistIds, 20)
  const artistResponses = await Promise.all(
    artistChunks.map((chunk) => fetchSpotify<SpotifyApi.MultipleArtistsResponse>(`artists?ids=${chunk.join(",")}`, token)),
  )
  const artistDetails = artistResponses.flatMap((response) => response.artists ?? [])

  const topSongs = [...filteredTracks]
    .sort((a, b) => (b.track.popularity ?? 0) - (a.track.popularity ?? 0))
    .slice(0, 6)
    .map((item) => ({
      id: item.track.id,
      name: item.track.name,
      artist: item.track.artists.map((artist) => artist.name).join(", "),
      image: item.track.album.images?.[0]?.url ?? "/placeholder.svg",
      duration: formatTrackDuration(item.track.duration_ms ?? 0),
      spotifyUrl: item.track.external_urls?.spotify ?? "https://open.spotify.com",
    }))

  const artists = [...artistDetails]
    .sort((a, b) => (b.followers?.total ?? 0) - (a.followers?.total ?? 0))
    .slice(0, 4)
    .map((artist) => ({
      id: artist.id,
      name: artist.name,
      image: artist.images?.[0]?.url ?? "/placeholder.svg",
      bio: fallbackBio(artist),
      followers: formatFollowers(artist.followers?.total ?? 0),
      followerCount: artist.followers?.total ?? 0,
      spotifyUrl: artist.external_urls?.spotify ?? "https://open.spotify.com",
      genres: (artist.genres ?? []).map(titleCase),
    }))

  const genreRatings = buildGenreRatings(artistDetails)

  const totalDurationMs = filteredTracks.reduce((sum, item) => sum + (item.track.duration_ms ?? 0), 0)
  const avgPopularity =
    filteredTracks.reduce((sum, item) => sum + (item.track.popularity ?? 0), 0) / Math.max(filteredTracks.length, 1)
  const overallRating = Number((avgPopularity / 10).toFixed(1))

  const playlistData: PlaylistData = {
    name: playlist.name,
    description: playlist.description || `Curated by ${playlist.owner?.display_name ?? "Spotify user"}`,
    coverImage: playlist.images?.[0]?.url ?? "/placeholder.svg",
    owner: playlist.owner?.display_name ?? "Unknown curator",
    spotifyUrl: playlist.external_urls?.spotify ?? "https://open.spotify.com",
    totalTracks: playlist.tracks.total ?? filteredTracks.length,
    totalDuration: formatPlaylistDuration(totalDurationMs),
    overallRating: Number.isFinite(overallRating) && overallRating > 0 ? overallRating : 7.2,
    artists: artists.length ? artists : [
      {
        id: "na",
        name: playlist.owner?.display_name ?? "Unknown",
        image: playlist.images?.[0]?.url ?? "/placeholder.svg",
        bio: "Fresh curation from a rising tastemaker.",
        followers: "--",
        followerCount: 0,
        spotifyUrl: playlist.external_urls?.spotify ?? "https://open.spotify.com",
        genres: [],
      },
    ],
    topSongs: topSongs.length
      ? topSongs
      : filteredTracks.slice(0, 6).map((item, index) => ({
          id: item.track.id ?? `${index}`,
          name: item.track.name,
          artist: item.track.artists.map((artist) => artist.name).join(", "),
          image: item.track.album.images?.[0]?.url ?? "/placeholder.svg",
          duration: formatTrackDuration(item.track.duration_ms ?? 0),
          spotifyUrl: item.track.external_urls?.spotify ?? "https://open.spotify.com",
        })),
    genreRatings,
    moodRatings: [...FALLBACK_MOODS],
    occasionRatings: [...FALLBACK_OCCASIONS],
    }

  return playlistData
}

interface SpotifyEmbedTrack {
  uri?: string
  title?: string
  subtitle?: string
  duration?: number
}

interface SpotifyEmbedPlaylistEntity {
  id?: string
  title?: string
  subtitle?: string
  description?: string
  coverArt?: { sources?: Array<{ url?: string | null }> }
  visualIdentity?: { image?: Array<{ url?: string | null }> }
  trackList?: SpotifyEmbedTrack[]
}

interface SpotifyEmbedPayload {
  props?: {
    pageProps?: {
      state?: {
        data?: {
          entity?: SpotifyEmbedPlaylistEntity
        }
      }
    }
  }
}

function cleanText(value?: string | null): string | undefined {
  if (!value) {
    return undefined
  }
  const normalized = value.replace(/\u00a0/gi, " ").replace(/\u00c2/gi, " ").trim()
  return normalized || undefined
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\u00a0/gi, " ")
    .replace(/\u00c2/gi, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function splitArtistNames(input?: string | null): string[] {
  const normalized = cleanText(input) ?? ""
  return normalized
    .split(/\s*(?:,|&|x|feat\.|ft\.)\s*/i)
    .map((name) => name.trim())
    .filter(Boolean)
}

function parseSpotifyUri(uri?: string | null): { type: string; id: string } | null {
  if (!uri?.startsWith("spotify:")) {
    return null
  }
  const [, type, id] = uri.split(":")
  if (!type || !id) {
    return null
  }
  return { type, id }
}

function extractIdFromUri(uri?: string | null): string | null {
  return parseSpotifyUri(uri)?.id ?? null
}

function spotifyUrlFromUri(uri?: string | null): string {
  const parsed = parseSpotifyUri(uri)
  if (!parsed) {
    return DEFAULT_SPOTIFY_URL
  }
  return `${DEFAULT_SPOTIFY_URL}/${parsed.type}/${parsed.id}`
}

async function fetchTrackThumbnails(trackIds: string[]): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(trackIds.filter(Boolean)))
  const entries = await Promise.all(
    uniqueIds.map(async (trackId) => {
      try {
        const response = await fetch(`${SPOTIFY_OEMBED_URL}?url=spotify:track:${trackId}`, {
          headers: EMBED_HEADERS,
          cache: "no-store",
        })
        if (!response.ok) {
          return [trackId, null] as const
        }
        const data = (await response.json()) as { thumbnail_url?: string }
        return [trackId, data.thumbnail_url ?? null] as const
      } catch {
        return [trackId, null] as const
      }
    }),
  )

  return entries.reduce<Record<string, string>>((acc, [id, thumbnail]) => {
    if (id && thumbnail) {
      acc[id] = thumbnail
    }
    return acc
  }, {})
}

function extractEmbedEntity(html: string): SpotifyEmbedPlaylistEntity | null {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]+?)<\/script>/)
  if (!match?.[1]) {
    return null
  }

  try {
    const payload = JSON.parse(match[1]) as SpotifyEmbedPayload
    return payload?.props?.pageProps?.state?.data?.entity ?? null
  } catch {
    return null
  }
}

function buildEmbedArtists(
  tracks: SpotifyEmbedTrack[],
  coverImage: string,
  owner: string,
  playlistUrl: string,
): PlaylistData["artists"] {
  const counts = new Map<string, number>()

  tracks.forEach((track) => {
    splitArtistNames(track.subtitle).forEach((name) => {
      counts.set(name, (counts.get(name) ?? 0) + 1)
    })
  })

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)

  if (!sorted.length) {
    const fallbackName = owner || "Spotify Curator"
    return [
      {
        id: slugify(fallbackName) || "spotify-curator",
        name: fallbackName,
        image: coverImage,
        bio: "Handpicked by Spotify editors.",
        followers: "--",
        followerCount: 0,
        spotifyUrl: playlistUrl,
        genres: [],
      },
    ]
  }

  return sorted.map(([name, count]) => ({
    id: slugify(name) || `artist-${count}`,
    name,
    image: coverImage,
    bio: count > 1 ? `Appears on ${count} tracks in this playlist.` : "Featured artist in this mix.",
    followers: "--",
    followerCount: 0,
    spotifyUrl: `${DEFAULT_SPOTIFY_URL}/search/${encodeURIComponent(name)}`,
    genres: [],
  }))
}

// Fallback to Spotify embed HTML when the Web API rejects public editorial playlists.
async function fetchPlaylistDataFromEmbed(playlistId: string): Promise<PlaylistData> {
  const response = await fetch(`${SPOTIFY_EMBED_BASE}/playlist/${playlistId}`, {
    headers: EMBED_HEADERS,
    cache: "no-store",
  })

  if (response.status === 404) {
    throw new PlaylistUnavailableError()
  }

  if (!response.ok) {
    const errorBody = await response.text()
    throw new Error(`Spotify embed request failed (${response.status}): ${errorBody.slice(0, 120)}`)
  }

  const html = await response.text()
  const entity = extractEmbedEntity(html)

  if (!entity?.trackList?.length) {
    throw new PlaylistUnavailableError("Spotify didn't expose this playlist's track data. Try a standard public playlist link.")
  }

  const playlistName = cleanText(entity.title) ?? "Spotify Playlist"
  const owner = cleanText(entity.subtitle) ?? "Spotify"
  const description = cleanText(entity.description) ?? `Curated by ${owner}`
  const coverImage =
    entity.coverArt?.sources?.find((source) => Boolean(source?.url))?.url ??
    entity.visualIdentity?.image?.find((image) => Boolean(image?.url))?.url ??
    "/placeholder.svg"
  const playlistUrl = `${DEFAULT_SPOTIFY_URL}/playlist/${entity.id ?? playlistId}`

  const totalDurationMs = entity.trackList.reduce((sum, track) => sum + (track.duration ?? 0), 0)

  const topTracks = entity.trackList.slice(0, MAX_TOP_SONGS)
  const trackIds = topTracks
    .map((track) => extractIdFromUri(track.uri))
    .filter((id): id is string => Boolean(id))
  const thumbnails = await fetchTrackThumbnails(trackIds)

  const topSongs = topTracks.map((track, index) => {
    const trackId = extractIdFromUri(track.uri) ?? `${index}`
    return {
      id: trackId,
      name: cleanText(track.title) ?? `Track ${index + 1}`,
      artist: cleanText(track.subtitle) ?? "Unknown artist",
      image: thumbnails[trackId] ?? coverImage,
      duration: formatTrackDuration(track.duration ?? 0),
      spotifyUrl: spotifyUrlFromUri(track.uri),
    }
  })

  const artists = buildEmbedArtists(entity.trackList, coverImage, owner, playlistUrl)

  return {
    name: playlistName,
    description,
    coverImage,
    owner,
    spotifyUrl: playlistUrl,
    totalTracks: entity.trackList.length,
    totalDuration: formatPlaylistDuration(totalDurationMs),
    overallRating: 7.2,
    artists,
    topSongs,
    genreRatings: buildGenreRatings([] as SpotifyApi.ArtistObjectFull[]),
    moodRatings: [...FALLBACK_MOODS],
    occasionRatings: [...FALLBACK_OCCASIONS],
  }
}

export async function fetchPlaylistData(playlistId: string): Promise<PlaylistData> {
  const cached = playlistCache.get(playlistId)
  if (cached && Date.now() < cached.expiresAt) {
    return clonePlaylistData(cached.data)
  }

  let primaryError: unknown

  try {
    const data = await fetchPlaylistDataViaApi(playlistId)
    playlistCache.set(playlistId, { data, expiresAt: Date.now() + PLAYLIST_CACHE_TTL_MS })
    return clonePlaylistData(data)
  } catch (error) {
    if (error instanceof PlaylistUnavailableError) {
      throw error
    }
    primaryError = error
    console.warn(`[spotify] Web API fetch failed for ${playlistId}. Falling back to embed scraper.`, error)
  }

  try {
    const data = await fetchPlaylistDataFromEmbed(playlistId)
    playlistCache.set(playlistId, { data, expiresAt: Date.now() + PLAYLIST_CACHE_TTL_MS })
    return clonePlaylistData(data)
  } catch (fallbackError) {
    if (fallbackError instanceof PlaylistUnavailableError) {
      throw fallbackError
    }
    if (primaryError instanceof Error && fallbackError instanceof Error) {
      throw new Error(`${primaryError.message} | Embed fallback failed: ${fallbackError.message}`)
    }
    if (primaryError instanceof Error) {
      throw primaryError
    }
    throw fallbackError
  }
}
