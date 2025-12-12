"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Music2, Loader2, Link, ArrowRight } from "lucide-react"

interface PlaylistInputProps {
  onAnalyze: (url: string) => Promise<void> | void
  isLoading: boolean
}

export function PlaylistInput({ onAnalyze, isLoading }: PlaylistInputProps) {
  const [url, setUrl] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (url.trim()) {
      onAnalyze(url)
    }
  }

  return (
    <section className="relative py-20 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="relative">
          {/* Glowing border effect */}
          <div className="absolute -inset-1 bg-gradient-to-r from-primary via-secondary to-accent rounded-2xl blur-lg opacity-50 animate-pulse" />

          <div className="relative bg-card rounded-2xl p-8 md:p-12 border border-border/50">
            <div className="text-center space-y-4 mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/20 mb-2">
                <Music2 className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground">Paste Your Playlist Link</h2>
              <p className="text-muted-foreground">Enter a Spotify playlist URL to get started with your analysis</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-secondary/20 to-accent/20 rounded-xl blur opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative flex items-center">
                  <Link className="absolute left-4 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="url"
                    placeholder="https://open.spotify.com/playlist/..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="pl-12 pr-4 py-6 text-lg bg-input border-border focus:border-primary focus:ring-primary/20 rounded-xl"
                    disabled={isLoading}
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={!url.trim() || isLoading}
                className="w-full py-6 text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity rounded-xl group"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analyzing Your Playlist...
                  </>
                ) : (
                  <>
                    Analyze Playlist
                    <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </Button>
            </form>

            {/* Example playlists */}
            <div className="mt-8 pt-6 border-t border-border/50">
              <p className="text-sm text-muted-foreground text-center mb-4">Or try with an example playlist</p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { label: "Today's Top Hits", url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M" },
                  { label: "RapCaviar", url: "https://open.spotify.com/playlist/37i9dQZF1DX0XUsuxWHRQd" },
                  { label: "Chill Hits", url: "https://open.spotify.com/playlist/37i9dQZF1DX4WYpdgoIcn6" },
                ].map((example) => (
                  <button
                    key={example.label}
                    onClick={() => setUrl(example.url)}
                    className="px-4 py-2 rounded-full bg-muted/50 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    type="button"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
