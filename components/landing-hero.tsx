"use client"

import { Music, Sparkles, Headphones, Radio } from "lucide-react"

export function LandingHero() {
  return (
    <section className="relative min-h-[70vh] flex flex-col items-center justify-center px-4 overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-3xl animate-pulse" />
        <div
          className="absolute bottom-20 right-10 w-96 h-96 bg-secondary/20 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        />
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/10 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "0.5s" }}
        />
      </div>

      {/* Floating music icons */}
      <div className="absolute inset-0 pointer-events-none">
        <Music
          className="absolute top-20 left-[15%] w-8 h-8 text-primary/40 animate-float"
          style={{ animationDelay: "0s" }}
        />
        <Sparkles
          className="absolute top-32 right-[20%] w-6 h-6 text-accent/40 animate-float"
          style={{ animationDelay: "0.5s" }}
        />
        <Headphones
          className="absolute bottom-40 left-[25%] w-10 h-10 text-secondary/40 animate-float"
          style={{ animationDelay: "1s" }}
        />
        <Radio
          className="absolute bottom-32 right-[15%] w-7 h-7 text-primary/40 animate-float"
          style={{ animationDelay: "1.5s" }}
        />
        <Music
          className="absolute top-1/2 left-[8%] w-6 h-6 text-accent/30 animate-float"
          style={{ animationDelay: "2s" }}
        />
        <Sparkles
          className="absolute top-1/3 right-[10%] w-8 h-8 text-secondary/30 animate-float"
          style={{ animationDelay: "0.8s" }}
        />
      </div>

      {/* Main content */}
      <div className="relative z-10 text-center space-y-6 max-w-4xl">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card/50 border border-border/50 backdrop-blur-sm">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-sm text-muted-foreground">AI-Powered Playlist Analysis</span>
        </div>

        <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-balance">
          <span className="text-foreground">Rate Your</span>
          <br />
          <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
            Spotify Playlist
          </span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto text-pretty">
          Discover deep insights about your music taste. Get ratings, artist breakdowns, mood analysis, and genre
          compatibility all in one place.
        </p>

        {/* Feature badges */}
        <div className="flex flex-wrap justify-center gap-3 pt-4">
          {["Artist Bios", "Mood Analysis", "Genre Ratings", "Top Tracks"].map((feature) => (
            <span
              key={feature}
              className="px-4 py-2 rounded-full bg-muted/50 text-sm font-medium text-foreground border border-border/30"
            >
              {feature}
            </span>
          ))}
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-muted-foreground">
        <span className="text-xs uppercase tracking-widest">Scroll to start</span>
        <div className="w-6 h-10 rounded-full border-2 border-muted-foreground/30 flex items-start justify-center p-2">
          <div className="w-1 h-2 bg-primary rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  )
}
