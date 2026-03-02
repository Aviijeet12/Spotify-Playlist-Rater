import { NextResponse } from "next/server"
import { flushPlaylistCache } from "@/lib/redis"

export async function POST() {
  const count = await flushPlaylistCache()
  return NextResponse.json({ flushed: count })
}
