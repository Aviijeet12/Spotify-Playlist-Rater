"use client"

import type { GenreRating } from "@/lib/types"
import { Disc3 } from "lucide-react"

interface GenreRatingsProps {
  ratings: GenreRating[]
}

export function GenreRatings({ ratings }: GenreRatingsProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-accent/20">
          <Disc3 className="w-6 h-6 text-accent" />
        </div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground">Genre Breakdown</h2>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border/50 space-y-5">
        {ratings.map((item) => (
          <div key={item.genre} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">{item.genre}</span>
              <span className="text-sm font-bold" style={{ color: item.color }}>
                {item.rating}/10
              </span>
            </div>
            <div className="h-3 rounded-full bg-muted/50 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${item.rating * 10}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
