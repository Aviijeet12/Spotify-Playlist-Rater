"use client"

import type { MoodRating } from "@/lib/types"
import { Heart } from "lucide-react"

interface MoodRatingsProps {
  ratings: MoodRating[]
}

export function MoodRatings({ ratings }: MoodRatingsProps) {
  const colors = ["#ff6b9d", "#00d4ff", "#ffd93d", "#c44cff", "#6bff8c"]

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-chart-4/20">
          <Heart className="w-6 h-6 text-chart-4" />
        </div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground">Mood Analysis</h2>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border/50 space-y-5">
        {ratings.map((item, index) => (
          <div key={item.mood} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">{item.emoji}</span>
                <span className="font-medium text-foreground">{item.mood}</span>
              </div>
              <span className="text-sm font-bold" style={{ color: colors[index] }}>
                {item.rating}/10
              </span>
            </div>
            <div className="h-3 rounded-full bg-muted/50 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${item.rating * 10}%`,
                  backgroundColor: colors[index],
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
