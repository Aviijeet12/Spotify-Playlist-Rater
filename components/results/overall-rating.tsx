"use client"

import { TrendingUp } from "lucide-react"

interface OverallRatingProps {
  rating: number
}

export function OverallRating({ rating }: OverallRatingProps) {
  const percentage = (rating / 10) * 100

  return (
    <section className="relative">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-secondary/5 to-accent/5 rounded-3xl" />

      <div className="relative p-8 md:p-12 rounded-3xl bg-card/30 border border-border/50">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
          {/* Rating display */}
          <div className="flex items-center gap-6">
            <div className="relative">
              {/* Circular progress */}
              <svg className="w-32 h-32 md:w-40 md:h-40 -rotate-90">
                <circle
                  cx="50%"
                  cy="50%"
                  r="45%"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-muted/30"
                />
                <circle
                  cx="50%"
                  cy="50%"
                  r="45%"
                  fill="none"
                  stroke="url(#ratingGradient)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${percentage * 2.83} 283`}
                  className="transition-all duration-1000 ease-out"
                />
                <defs>
                  <linearGradient id="ratingGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="oklch(0.75 0.25 330)" />
                    <stop offset="50%" stopColor="oklch(0.7 0.2 180)" />
                    <stop offset="100%" stopColor="oklch(0.8 0.22 90)" />
                  </linearGradient>
                </defs>
              </svg>
              {/* Rating number */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl md:text-5xl font-bold text-foreground">{rating}</span>
                <span className="text-sm text-muted-foreground">/10</span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground">Overall Rating</h2>
              <p className="text-muted-foreground">Based on composition, variety & coherence</p>
              <div className="flex items-center gap-2 text-accent">
                <TrendingUp className="w-5 h-5" />
                <span className="font-medium">Excellent playlist!</span>
              </div>
            </div>
          </div>

          {/* Rating breakdown */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full lg:w-auto">
            {[
              { label: "Variety", value: 9.1, color: "text-primary" },
              { label: "Flow", value: 8.4, color: "text-secondary" },
              { label: "Coherence", value: 8.9, color: "text-accent" },
              { label: "Popularity", value: 8.2, color: "text-chart-4" },
            ].map((item) => (
              <div key={item.label} className="p-4 rounded-xl bg-muted/30 text-center">
                <div className={`text-2xl font-bold ${item.color}`}>{item.value}</div>
                <div className="text-sm text-muted-foreground">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
