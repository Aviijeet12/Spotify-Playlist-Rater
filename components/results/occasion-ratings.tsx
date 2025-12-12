"use client"

import type { OccasionRating } from "@/lib/types"
import { Calendar, Check, X } from "lucide-react"

interface OccasionRatingsProps {
  ratings: OccasionRating[]
}

export function OccasionRatings({ ratings }: OccasionRatingsProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-chart-5/20">
          <Calendar className="w-6 h-6 text-chart-5" />
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">Best For</h2>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {ratings.map((item) => {
          const isGood = item.rating >= 7
          const isMedium = item.rating >= 5 && item.rating < 7

          return (
            <div
              key={item.occasion}
              className={`relative p-5 rounded-xl border transition-all ${
                isGood
                  ? "bg-chart-5/10 border-chart-5/30"
                  : isMedium
                    ? "bg-accent/10 border-accent/30"
                    : "bg-muted/30 border-border/50"
              }`}
            >
              <div className="absolute top-3 right-3">
                {isGood ? (
                  <Check className="w-5 h-5 text-chart-5" />
                ) : isMedium ? (
                  <span className="text-accent text-sm">~</span>
                ) : (
                  <X className="w-5 h-5 text-muted-foreground" />
                )}
              </div>

              <div className="space-y-2">
                <div
                  className={`text-2xl font-bold ${
                    isGood ? "text-chart-5" : isMedium ? "text-accent" : "text-muted-foreground"
                  }`}
                >
                  {item.rating}
                </div>
                <div className="text-sm text-foreground font-medium leading-tight">{item.occasion}</div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
