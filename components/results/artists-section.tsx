"use client"

import type { Artist } from "@/lib/types"
import { Users } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

interface ArtistsSectionProps {
  artists: Artist[]
}

export function ArtistsSection({ artists }: ArtistsSectionProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/20">
          <Users className="w-6 h-6 text-primary" />
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">Featured Artists</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {artists.map((artist, index) => (
          <Link
            key={artist.id}
            href={artist.spotifyUrl}
            target="_blank"
            rel="noreferrer"
            className="group relative overflow-hidden rounded-2xl bg-card border border-border/50 hover:border-primary/50 transition-all duration-300 block"
            aria-label={`Open ${artist.name} on Spotify`}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity" />

            <div className="relative p-6 flex gap-5">
              {/* Artist image */}
              <div className="relative shrink-0">
                <div className="w-24 h-24 md:w-28 md:h-28 rounded-full overflow-hidden ring-2 ring-border group-hover:ring-primary/50 transition-all">
                  <Image
                    src={artist.image || "/placeholder.svg"}
                    alt={artist.name}
                    width={112}
                    height={112}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-card border-2 border-background flex items-center justify-center text-sm font-bold text-primary">
                  #{index + 1}
                </div>
              </div>

              {/* Artist info */}
              <div className="flex-1 min-w-0 space-y-2">
                <h3 className="text-xl font-bold text-foreground truncate">{artist.name}</h3>
                <p className="text-sm text-muted-foreground line-clamp-3">{artist.bio}</p>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-secondary font-semibold">{artist.followers}</span>
                  <span className="text-muted-foreground">followers</span>
                </div>
                {artist.genres.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {artist.genres.slice(0, 3).map((genre) => (
                      <span key={genre} className="px-2 py-1 rounded-full bg-muted/40">
                        {genre}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
