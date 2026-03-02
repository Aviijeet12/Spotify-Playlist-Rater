import type { PlaylistData, GenreRating, MoodRating, OccasionRating } from "@/lib/types"
import {
  chunkArray,
  formatFollowers,
  formatPlaylistDuration,
  formatTrackDuration,
  titleCase,
} from "@/lib/utils"

const GENRE_COLORS = ["#ff6b9d", "#00d4ff", "#ffd93d", "#c44cff", "#6bff8c"]

const DEFAULT_GENRE_PROFILE: GenreRating[] = [
  { genre: "Pop", rating: 7.2, color: GENRE_COLORS[0] },
  { genre: "Indie", rating: 6.8, color: GENRE_COLORS[1] },
  { genre: "Electronic", rating: 6.4, color: GENRE_COLORS[2] },
]

const MOOD_PRESETS = [
  { label: "Chill Drift", emoji: "😌", keywords: ["chill", "ambient", "lofi", "indie", "acoustic", "soul"] },
  { label: "High Voltage", emoji: "⚡", keywords: ["pop", "dance", "edm", "house", "electro", "club"] },
  { label: "Sunset Cruise", emoji: "🌇", keywords: ["retro", "synth", "alt", "rock", "wave", "psychedelic"] },
  { label: "Romantic Pulse", emoji: "💕", keywords: ["r&b", "latin", "romance", "soul", "smooth"] },
  { label: "Midnight Focus", emoji: "🌙", keywords: ["focus", "instrumental", "classical", "jazz", "ambient"] },
  { label: "Stormy Emotions", emoji: "🌧️", keywords: ["emo", "sad", "melancholy", "grunge", "dark"] },
]

const OCCASION_PRESETS = [
  "Workout",
  "Road Trip",
  "Focus Session",
  "Dinner Party",
  "Late Night Drive",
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

  const artists = formatArtistHighlights(artistDetails, {
    ownerName: playlist.owner?.display_name ?? "Unknown",
    coverImage: playlist.images?.[0]?.url ?? "/placeholder.svg",
    playlistUrl: playlist.external_urls?.spotify ?? DEFAULT_SPOTIFY_URL,
  })

  const genreRatings = buildGenreRatings(artistDetails)

  const totalDurationMs = filteredTracks.reduce((sum, item) => sum + (item.track.duration_ms ?? 0), 0)
  const avgPopularity =
    filteredTracks.reduce((sum, item) => sum + (item.track.popularity ?? 0), 0) / Math.max(filteredTracks.length, 1)
  const avgDurationMs =
    filteredTracks.reduce((sum, item) => sum + (item.track.duration_ms ?? 0), 0) / Math.max(filteredTracks.length, 1)

  const moodRatings = deriveMoodRatings(genreRatings, avgPopularity, avgDurationMs)
  const occasionRatings = deriveOccasionRatings({
    avgPopularity,
    avgDurationMs,
    totalDurationMs,
    genreCount: genreRatings.length,
    trackCount: filteredTracks.length,
  })
  const computedOverall = calculateOverallRating({
    avgPopularity,
    moodRatings,
    occasionRatings,
    genreRatings,
    trackCount: filteredTracks.length,
    avgDurationMs,
    totalDurationMs,
    genreCount: genreRatings.length,
  })

  const playlistData: PlaylistData = {
    name: playlist.name,
    description: playlist.description || `Curated by ${playlist.owner?.display_name ?? "Spotify user"}`,
    coverImage: playlist.images?.[0]?.url ?? "/placeholder.svg",
    owner: playlist.owner?.display_name ?? "Unknown curator",
    spotifyUrl: playlist.external_urls?.spotify ?? "https://open.spotify.com",
    totalTracks: playlist.tracks.total ?? filteredTracks.length,
    totalDuration: formatPlaylistDuration(totalDurationMs),
    overallRating: Number.isFinite(computedOverall) && computedOverall > 0 ? computedOverall : 7.2,
    artists,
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
    moodRatings,
    occasionRatings,
    similarPlaylists: [],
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
  const allTrackIds = entity.trackList
    .map((track) => extractIdFromUri(track.uri))
    .filter((id): id is string => Boolean(id))
  const { tracks: enrichedTracks, artists: enrichedArtists } = await enrichEmbedPlaylist(allTrackIds)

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

  const avgPopularity =
    enrichedTracks.length > 0
      ? enrichedTracks.reduce((sum: number, track: SpotifyApi.TrackObjectFull) => sum + (track.popularity ?? 0), 0) /
        enrichedTracks.length
      : 72
  const avgDurationMs =
    enrichedTracks.length > 0
      ? enrichedTracks.reduce((sum: number, track: SpotifyApi.TrackObjectFull) => sum + (track.duration_ms ?? 0), 0) /
        enrichedTracks.length
      : totalDurationMs / Math.max(entity.trackList.length, 1)

  const genreRatings = enrichedArtists.length ? buildGenreRatings(enrichedArtists) : [...DEFAULT_GENRE_PROFILE]
  const artists = enrichedArtists.length
    ? formatArtistHighlights(enrichedArtists, { ownerName: owner, coverImage, playlistUrl })
    : buildEmbedArtists(entity.trackList, coverImage, owner, playlistUrl)

  const moodRatings = deriveMoodRatings(genreRatings, avgPopularity, avgDurationMs)
  const occasionRatings = deriveOccasionRatings({
    avgPopularity,
    avgDurationMs,
    totalDurationMs,
    genreCount: genreRatings.length,
    trackCount: entity.trackList.length,
  })
  const overallRating = calculateOverallRating({
    avgPopularity,
    moodRatings,
    occasionRatings,
    genreRatings,
    trackCount: entity.trackList.length,
    avgDurationMs,
    totalDurationMs,
    genreCount: genreRatings.length,
  })

  return {
    name: playlistName,
    description,
    coverImage,
    owner,
    spotifyUrl: playlistUrl,
    totalTracks: entity.trackList.length,
    totalDuration: formatPlaylistDuration(totalDurationMs),
    overallRating,
    artists,
    topSongs,
    genreRatings,
    moodRatings,
    occasionRatings,
    similarPlaylists: [],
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

function formatArtistHighlights(
  artistDetails: SpotifyApi.ArtistObjectFull[],
  fallback: { ownerName: string; coverImage: string; playlistUrl: string },
): PlaylistData["artists"] {
  const highlights = [...artistDetails]
    .filter((artist): artist is SpotifyApi.ArtistObjectFull => Boolean(artist?.id))
    .sort((a, b) => (b.followers?.total ?? 0) - (a.followers?.total ?? 0))
    .slice(0, 4)
    .map((artist) => ({
      id: artist.id,
      name: artist.name,
      image: artist.images?.[0]?.url ?? "/placeholder.svg",
      bio: fallbackBio(artist),
      followers: formatFollowers(artist.followers?.total ?? 0),
      followerCount: artist.followers?.total ?? 0,
      spotifyUrl: artist.external_urls?.spotify ?? DEFAULT_SPOTIFY_URL,
      genres: (artist.genres ?? []).map(titleCase),
    }))

  if (highlights.length) {
    return highlights
  }

  const fallbackName = fallback.ownerName || "Spotify Curator"
  return [
    {
      id: slugify(fallbackName) || "playlist-owner",
      name: fallbackName,
      image: fallback.coverImage,
      bio: "Fresh curation from a rising tastemaker.",
      followers: "--",
      followerCount: 0,
      spotifyUrl: fallback.playlistUrl,
      genres: [],
    },
  ]
}

interface OccasionMetricInput {
  avgPopularity: number
  avgDurationMs: number
  totalDurationMs: number
  genreCount: number
  trackCount: number
}

interface OverallRatingInput extends OccasionMetricInput {
  moodRatings: MoodRating[]
  occasionRatings: OccasionRating[]
  genreRatings: GenreRating[]
}

function clampRating(value: number, min = 0, max = 10): number {
  if (Number.isNaN(value)) {
    return min
  }
  return Math.min(max, Math.max(min, value))
}

function average(values: number[], fallback: number): number {
  if (!values.length) {
    return fallback
  }
  const sum = values.reduce((total, value) => total + value, 0)
  return sum / values.length
}

function deriveMoodRatings(genreRatings: GenreRating[], avgPopularity: number, avgDurationMs: number): MoodRating[] {
  const popularityScore = clampRating(avgPopularity / 10, 4, 9.8)
  const paceMinutes = avgDurationMs > 0 ? avgDurationMs / 60000 : 3.5
  const smoothnessScore = clampRating(10 - Math.abs(paceMinutes - 3.5) * 2, 4, 9.5)

  const usableGenres = genreRatings.length ? genreRatings : [...DEFAULT_GENRE_PROFILE]
  const moodMap = new Map<string, MoodRating>()

  usableGenres.forEach((genre, index) => {
    const lower = genre.genre.toLowerCase()
    const preset =
      MOOD_PRESETS.find((entry) => entry.keywords.some((keyword) => lower.includes(keyword))) ??
      MOOD_PRESETS[index % MOOD_PRESETS.length]
    const rating = clampRating(genre.rating * 0.6 + popularityScore * 0.25 + smoothnessScore * 0.15)
    const existing = moodMap.get(preset.label)
    if (!existing || rating > existing.rating) {
      moodMap.set(preset.label, {
        mood: preset.label,
        emoji: preset.emoji,
        rating: Number(rating.toFixed(1)),
      })
    }
  })

  const moods = Array.from(moodMap.values())
  const usedLabels = new Set(moods.map((item) => item.mood))
  let presetIndex = 0
  while (moods.length < 5) {
    let preset = MOOD_PRESETS[presetIndex % MOOD_PRESETS.length]
    presetIndex += 1
    let label = preset.label
    let attempt = 1
    while (usedLabels.has(label) && attempt < 4) {
      label = `${preset.label} #${attempt + 1}`
      attempt += 1
    }
    if (usedLabels.has(label)) {
      label = `Mood Pulse ${moods.length + 1}`
    }

    usedLabels.add(label)
    const rating = clampRating(popularityScore * 0.4 + smoothnessScore * 0.4 + 6.5 - moods.length * 0.3)
    moods.push({
      mood: label,
      emoji: preset.emoji,
      rating: Number(rating.toFixed(1)),
    })
  }

  return moods.slice(0, 5)
}

function deriveOccasionRatings(metrics: OccasionMetricInput): OccasionRating[] {
  const energyScore = clampRating(metrics.avgPopularity / 10, 4, 9.8)
  const durationHours = metrics.totalDurationMs > 0 ? metrics.totalDurationMs / 3600000 : 1
  const staminaScore = clampRating(Math.min(durationHours / 2, 1) * 10, 4, 9.5)
  const paceMinutes = metrics.avgDurationMs > 0 ? metrics.avgDurationMs / 60000 : 3.5
  const smoothnessScore = clampRating(10 - Math.abs(paceMinutes - 3.4) * 2, 4, 9.2)
  const calmScore = clampRating(10 - energyScore + 4, 4, 9.5)
  const varietyScore = clampRating((metrics.genreCount / 5) * 10, 4, 9.5)
  const depthScore = clampRating(Math.min(metrics.trackCount / 80, 1) * 10, 4, 9.3)

  return OCCASION_PRESETS.map((occasion) => {
    let rating: number
    switch (occasion) {
      case "Workout":
        rating = energyScore * 0.75 + smoothnessScore * 0.15 + 1
        break
      case "Road Trip":
        rating = staminaScore * 0.6 + varietyScore * 0.25 + energyScore * 0.15
        break
      case "Focus Session":
        rating = calmScore * 0.65 + smoothnessScore * 0.25 + depthScore * 0.1
        break
      case "Dinner Party":
        rating = varietyScore * 0.5 + calmScore * 0.3 + smoothnessScore * 0.2
        break
      case "Late Night Drive":
      default:
        rating = calmScore * 0.7 + staminaScore * 0.2 + smoothnessScore * 0.1
        break
    }

    return {
      occasion,
      rating: Number(clampRating(rating, 4, 9.8).toFixed(1)),
    }
  })
}

function calculateOverallRating(input: OverallRatingInput): number {
  const energyScore = clampRating(input.avgPopularity / 10, 4, 9.8)
  const moodScore = clampRating(average(input.moodRatings.map((item) => item.rating), 7))
  const occasionScore = clampRating(average(input.occasionRatings.map((item) => item.rating), 7))
  const genreRichness = clampRating(
    input.genreRatings.length
      ? input.genreRatings.reduce((sum, genre) => sum + genre.rating, 0) / input.genreRatings.length
      : average(DEFAULT_GENRE_PROFILE.map((genre) => genre.rating), 6.5),
  )
  const depthScore = clampRating(Math.min(input.trackCount / 80, 1) * 10, 4, 9.3)
  const paceMinutes = input.avgDurationMs > 0 ? input.avgDurationMs / 60000 : 3.5
  const pacingScore = clampRating(10 - Math.abs(paceMinutes - 3.5) * 2, 4, 9.2)
  const cohesionScore = clampRating(10 - Math.abs(moodScore - occasionScore), 4, 9.5)

  const combined =
    energyScore * 0.35 +
    genreRichness * 0.2 +
    moodScore * 0.15 +
    occasionScore * 0.1 +
    depthScore * 0.1 +
    pacingScore * 0.05 +
    cohesionScore * 0.05

  return Number(clampRating(combined, 5.5, 9.8).toFixed(1))
}

async function enrichEmbedPlaylist(trackIds: string[]): Promise<{
  tracks: SpotifyApi.TrackObjectFull[]
  artists: SpotifyApi.ArtistObjectFull[]
}> {
  if (!trackIds.length) {
    return { tracks: [], artists: [] }
  }

  try {
    const token = await getSpotifyAccessToken()
    const limitedTrackIds = trackIds.slice(0, 80)
    const trackChunks = chunkArray(limitedTrackIds, 50)
    const trackResponses = await Promise.allSettled(
      trackChunks.map((chunk) => fetchSpotify<SpotifyApi.MultipleTracksResponse>(`tracks?ids=${chunk.join(",")}`, token)),
    )
    const tracks = trackResponses
      .flatMap((result) => (result.status === "fulfilled" ? result.value.tracks ?? [] : []))
      .filter((track): track is SpotifyApi.TrackObjectFull => Boolean(track?.id))

    const artistIds = Array.from(
      new Set(
        tracks
          .flatMap((track) => track.artists?.map((artist) => artist.id))
          .filter((id): id is string => Boolean(id)),
      ),
    ).slice(0, 40)

    if (!artistIds.length) {
      return { tracks, artists: [] }
    }

    const artistChunks = chunkArray(artistIds, 20)
    const artistResponses = await Promise.allSettled(
      artistChunks.map((chunk) => fetchSpotify<SpotifyApi.MultipleArtistsResponse>(`artists?ids=${chunk.join(",")}`, token)),
    )

    const artists = artistResponses
      .flatMap((result) => (result.status === "fulfilled" ? result.value.artists ?? [] : []))
      .filter((artist): artist is SpotifyApi.ArtistObjectFull => Boolean(artist?.id))

    return { tracks, artists }
  } catch (error) {
    console.warn("[spotify] Failed to enrich embed playlist with track data", error)
    return { tracks: [], artists: [] }
  }
}

interface SpotifySearchPlaylistsResponse {
  playlists?: {
    items?: Array<{
      id?: string
      name?: string
      description?: string | null
      external_urls?: { spotify?: string }
      images?: Array<{ url?: string }>
      owner?: { display_name?: string }
    }>
  }
}

export async function searchSimilarPlaylists(
  genres: string[],
  artistNames: string[],
  playlistName: string,
): Promise<import("@/lib/types").SimilarPlaylist[]> {
  try {
    const token = await getSpotifyAccessToken()

    // Build search queries from genres and artist names
    const searchTerms: string[] = []
    if (genres.length > 0) {
      searchTerms.push(genres.slice(0, 2).join(" "))
    }
    if (artistNames.length > 0) {
      searchTerms.push(artistNames[0])
    }
    if (searchTerms.length === 0) {
      searchTerms.push(playlistName)
    }

    const queries = [
      ...genres.slice(0, 2).map((g) => g.toLowerCase()),
      ...artistNames.slice(0, 2).map((a) => `${a} mix`),
      searchTerms.join(" "),
    ].slice(0, 4)

    const results = await Promise.allSettled(
      queries.map((q) =>
        fetchSpotify<SpotifySearchPlaylistsResponse>(
          `search?q=${encodeURIComponent(q)}&type=playlist&limit=3`,
          token,
        ),
      ),
    )

    const seen = new Set<string>()
    const playlists: import("@/lib/types").SimilarPlaylist[] = []

    for (const result of results) {
      if (result.status !== "fulfilled") continue
      const items = result.value.playlists?.items ?? []
      for (const item of items) {
        if (!item?.name || !item?.id) continue
        const lowerName = item.name.toLowerCase()
        if (seen.has(item.id) || lowerName === playlistName.toLowerCase()) continue
        seen.add(item.id)
        playlists.push({
          name: item.name,
          description: cleanText(item.description) ?? `By ${item.owner?.display_name ?? "Spotify"}`,
          reason: "Shares similar genres and vibes with your playlist.",
          spotifySearchUrl: item.external_urls?.spotify ?? `https://open.spotify.com/playlist/${item.id}`,
        })
      }
    }

    return playlists.slice(0, 5)
  } catch (error) {
    console.warn("[spotify] searchSimilarPlaylists failed", error)
    return []
  }
}
