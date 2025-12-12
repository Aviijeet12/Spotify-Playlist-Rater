"use client"

import type { PlaylistData } from "@/lib/types"
import { Clock, Music, ListMusic, ExternalLink } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"

interface PlaylistHeaderProps {
  data: PlaylistData
}

export function PlaylistHeader({ data }: PlaylistHeaderProps) {
  return (
    <section className="relative">
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent rounded-3xl" />

      <div className="relative flex flex-col md:flex-row items-center gap-8 p-6 md:p-10 rounded-3xl bg-card/50 border border-border/50">
        {/* Playlist cover */}
        <div className="relative group">
          <div className="absolute -inset-2 bg-gradient-to-r from-primary via-secondary to-accent rounded-2xl blur-lg opacity-50 group-hover:opacity-75 transition-opacity" />
          <div className="relative w-48 h-48 md:w-56 md:h-56 rounded-xl overflow-hidden">
            <Image src={data.coverImage || "/placeholder.svg"} alt={data.name} fill className="object-cover" />
          </div>
        </div>

        {/* Playlist info */}
        <div className="flex-1 text-center md:text-left space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 text-primary text-sm font-medium">
            <ListMusic className="w-4 h-4" />
            Playlist
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground text-balance">{data.name}</h1>

          <p className="text-muted-foreground text-lg max-w-xl">{data.description}</p>
          <p className="text-sm text-muted-foreground">Curated by {data.owner}</p>

          <div className="flex flex-wrap justify-center md:justify-start gap-6 pt-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Music className="w-5 h-5 text-primary" />
              <span className="font-medium text-foreground">{data.totalTracks}</span>
              <span>tracks</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-5 h-5 text-secondary" />
              <span className="font-medium text-foreground">{data.totalDuration}</span>
            </div>
          </div>

          <div className="pt-4">
            <Button variant="secondary" asChild>
              <Link href={data.spotifyUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="w-4 h-4 mr-2" />
                Open in Spotify
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
