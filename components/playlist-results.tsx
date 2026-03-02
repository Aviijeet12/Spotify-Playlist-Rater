"use client"

import { PlaylistHeader } from "./results/playlist-header"
import { OverallRating } from "./results/overall-rating"
import { ArtistsSection } from "./results/artists-section"
import { TopSongsSection } from "./results/top-songs-section"
import { GenreRatings } from "./results/genre-ratings"
import { MoodRatings } from "./results/mood-ratings"
import { OccasionRatings } from "./results/occasion-ratings"
import { SimilarPlaylistsSection } from "./results/similar-playlists-section"
import type { PlaylistData } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"

interface PlaylistResultsProps {
  data: PlaylistData
  onReset: () => void
}

export function PlaylistResults({ data, onReset }: PlaylistResultsProps) {
  return (
    <div className="min-h-screen pb-20">
      {/* Back button */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <Button variant="ghost" onClick={onReset} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Analyze Another Playlist
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8 space-y-12">
        <PlaylistHeader data={data} />
        <OverallRating rating={data.overallRating} />

        <div className="grid lg:grid-cols-2 gap-8">
          <GenreRatings ratings={data.genreRatings} />
          <MoodRatings ratings={data.moodRatings} />
        </div>

        <OccasionRatings ratings={data.occasionRatings} />
        <ArtistsSection artists={data.artists} />
        <TopSongsSection songs={data.topSongs} />

        {/* Similar Playlists - at the very end */}
        {data.similarPlaylists && data.similarPlaylists.length > 0 && (
          <SimilarPlaylistsSection playlists={data.similarPlaylists} />
        )}
      </div>
    </div>
  )
}
