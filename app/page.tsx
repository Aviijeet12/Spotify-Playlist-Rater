"use client"

import { useState } from "react"
import { LandingHero } from "@/components/landing-hero"
import { PlaylistInput } from "@/components/playlist-input"
import { PlaylistResults } from "@/components/playlist-results"
import { useToast } from "@/hooks/use-toast"
import type { PlaylistData } from "@/lib/types"

export default function Home() {
  const [playlistData, setPlaylistData] = useState<PlaylistData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const handleAnalyze = async (url: string) => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistUrl: url }),
      })

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}))
        throw new Error(errorBody.error || "We could not analyze that playlist.")
      }

      const data = (await response.json()) as PlaylistData
      setPlaylistData(data)
      toast({
        title: "Playlist analyzed",
        description: `Pulled ${data.totalTracks} tracks in ${data.totalDuration}.`,
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error."
      toast({
        title: "Analysis failed",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = () => {
    setPlaylistData(null)
    toast({ title: "Reset", description: "Paste another Spotify playlist to analyze." })
  }

  return (
    <main className="min-h-screen overflow-x-hidden">
      {!playlistData ? (
        <>
          <LandingHero />
          <PlaylistInput onAnalyze={handleAnalyze} isLoading={isLoading} />
        </>
      ) : (
        <PlaylistResults data={playlistData} onReset={handleReset} />
      )}
    </main>
  )
}
