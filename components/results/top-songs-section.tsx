"use client"

import type { Song } from "@/lib/types"
import { Music, Play, Clock } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

interface TopSongsSectionProps {
  songs: Song[]
}

export function TopSongsSection({ songs }: TopSongsSectionProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-secondary/20">
          <Music className="w-6 h-6 text-secondary" />
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">Top Tracks</h2>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {songs.map((song, index) => (
          <Link
            key={song.id}
            href={song.spotifyUrl}
            target="_blank"
            rel="noreferrer"
            className="group relative overflow-hidden rounded-xl bg-card border border-border/50 hover:border-secondary/50 transition-all duration-300 block"
            aria-label={`Open ${song.name} on Spotify`}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent z-10" />

            {/* Song artwork */}
            <div className="relative aspect-square">
              <Image
                src={song.image || "/placeholder.svg"}
                alt={song.name}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-500"
              />

              {/* Play button overlay */}
              <div className="absolute inset-0 flex items-center justify-center z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
                  <Play className="w-6 h-6 text-primary-foreground fill-current ml-1" />
                </div>
              </div>

              {/* Track number */}
              <div className="absolute top-3 left-3 z-20 w-8 h-8 rounded-full bg-background/80 backdrop-blur-sm flex items-center justify-center text-sm font-bold text-foreground">
                {index + 1}
              </div>
            </div>

            {/* Song info */}
            <div className="relative z-20 p-4 -mt-16">
              <h3 className="font-bold text-foreground truncate">{song.name}</h3>
              <p className="text-sm text-muted-foreground truncate">{song.artist}</p>
              <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                <span>{song.duration}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
