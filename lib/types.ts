export interface Artist {
  id: string
  name: string
  image: string
  bio: string
  followers: string
  followerCount: number
  spotifyUrl: string
  genres: string[]
}

export interface Song {
  id: string
  name: string
  artist: string
  image: string
  duration: string
  spotifyUrl: string
}

export interface GenreRating {
  genre: string
  rating: number
  color: string
}

export interface MoodRating {
  mood: string
  rating: number
  emoji: string
}

export interface OccasionRating {
  occasion: string
  rating: number
}

export interface SimilarPlaylist {
  name: string
  description: string
  reason: string
  spotifySearchUrl: string
}

export interface PlaylistData {
  name: string
  description: string
  coverImage: string
  owner: string
  spotifyUrl: string
  totalTracks: number
  totalDuration: string
  overallRating: number
  artists: Artist[]
  topSongs: Song[]
  genreRatings: GenreRating[]
  moodRatings: MoodRating[]
  occasionRatings: OccasionRating[]
  similarPlaylists: SimilarPlaylist[]
}
