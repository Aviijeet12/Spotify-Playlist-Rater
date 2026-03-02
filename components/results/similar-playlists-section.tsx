"use client"

import type { SimilarPlaylist } from "@/lib/types"
import { Compass, ExternalLink, Sparkles } from "lucide-react"
import Link from "next/link"

interface SimilarPlaylistsSectionProps {
  playlists: SimilarPlaylist[]
}

export function SimilarPlaylistsSection({ playlists }: SimilarPlaylistsSectionProps) {
  if (!playlists.length) return null

  return (
    <section className="space-y-8">
      {/* Section header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-primary">Explore More</span>
        </div>
        <div className="flex items-center justify-center gap-3">
          <div className="p-2 rounded-lg bg-primary/20">
            <Compass className="w-6 h-6 text-primary" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-foreground">
            Playlists You&apos;ll Love
          </h2>
        </div>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Based on your taste, here are similar playlists worth exploring
        </p>
      </div>

      {/* Playlist cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {playlists.map((playlist, index) => {
          const gradients = [
            "from-pink-500/20 via-rose-500/10 to-transparent",
            "from-cyan-500/20 via-blue-500/10 to-transparent",
            "from-amber-500/20 via-yellow-500/10 to-transparent",
            "from-violet-500/20 via-purple-500/10 to-transparent",
            "from-emerald-500/20 via-green-500/10 to-transparent",
          ]
          const borderColors = [
            "hover:border-pink-500/40",
            "hover:border-cyan-500/40",
            "hover:border-amber-500/40",
            "hover:border-violet-500/40",
            "hover:border-emerald-500/40",
          ]
          const numberColors = [
            "text-pink-400",
            "text-cyan-400",
            "text-amber-400",
            "text-violet-400",
            "text-emerald-400",
          ]

          return (
            <Link
              key={`${playlist.name}-${index}`}
              href={playlist.spotifySearchUrl}
              target="_blank"
              rel="noreferrer"
              className={`group relative overflow-hidden rounded-2xl bg-card border border-border/50 ${borderColors[index % borderColors.length]} transition-all duration-300 hover:shadow-lg hover:-translate-y-1 block`}
              aria-label={`Search for ${playlist.name} on Spotify`}
            >
              {/* Gradient background */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${gradients[index % gradients.length]} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
              />

              <div className="relative p-5 space-y-3">
                {/* Index number */}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-3xl font-black ${numberColors[index % numberColors.length]} opacity-40`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>

                {/* Playlist name */}
                <h3 className="font-bold text-foreground text-lg leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                  {playlist.name}
                </h3>

                {/* Description */}
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {playlist.description}
                </p>

                {/* Reason tag */}
                <div className="pt-2">
                  <span className="inline-block text-xs px-3 py-1.5 rounded-full bg-muted/50 text-muted-foreground leading-tight line-clamp-1">
                    {playlist.reason}
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
