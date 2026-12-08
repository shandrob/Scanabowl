import { cleanPath, countingEnabled, isBot, recordVisit } from "@/lib/visits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_VISIT_PATH =
  /^\/$|^\/(nl|en|de|fr)(\/(about|affiliate|best|blog|brands|compare|contact|foods|how-we-score|label-decoder|my-pet|pet-insurance|privacy|suggest|terms)(\/[A-Za-z0-9._%-]+)*)?$/;

/** One page view, sent by the browser (components/analytics/SiteAnalytics.tsx). Always answers 204. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  if (!countingEnabled()) return done;
  if ((req.headers.get("sec-fetch-site") ?? "").toLowerCase() === "cross-site") return done;
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) return done;
    } catch {
      return done;
    }
  }
  const ua = req.headers.get("user-agent");
  if (isBot(ua)) return done;
  let path: string | null = null;
  try {
    path = cleanPath(((await req.json()) as { p?: unknown }).p);
  } catch {
    return done;
  }
  if (!path || !ALLOWED_VISIT_PATH.test(path)) return done;
  const ip =
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown";
  const secret = process.env.STATS_SALT ?? process.env.STATS_KEY ?? "scanabowl";
  await recordVisit(path, ip, ua ?? "", secret);
  return done;
}
