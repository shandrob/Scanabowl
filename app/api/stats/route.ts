import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { dayKey, readDay } from "@/lib/visits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function keyMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || expected.length < 16 || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Today's (or ?date=YYYY-MM-DD) visitor numbers, for the owner's own tools only.
 * Needs the secret STATS_KEY in the "x-stats-key" header.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = process.env.STATS_KEY;
  const given = req.headers.get("x-stats-key");
  if (!keyMatches(given, key)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const date = url.searchParams.get("date");
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dayKey();
  const stats = await readDay(day);
  if (!stats) return NextResponse.json({ error: "counter not set up" }, { status: 503 });
  return NextResponse.json(stats, { headers: { "Cache-Control": "no-store" } });
}
