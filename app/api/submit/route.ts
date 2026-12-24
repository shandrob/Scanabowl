import { NextResponse } from "next/server";
import { parseSubmission, subject, toHtml, toText } from "@/lib/submissions";

export const runtime = "nodejs";

/**
 * Receives the suggestion / brand / report / contact forms and e-mails them to the owner.
 * Needs RESEND_API_KEY (https://resend.com). Without it the API answers "not_configured" and the
 * form falls back to a mailto: link, so visitors are never left with a dead end.
 */

// best-effort in-memory rate limit (per server instance)
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 10_000) {
    for (const [k, v] of hits) {
      if (v.reset < now) hits.delete(k);
    }
    if (hits.size > 10_000) {
      const oldest = hits.keys().next().value;
      if (oldest !== undefined) hits.delete(oldest);
    }
  }
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 3600_000 });
    return false;
  }
  h.n += 1;
  return h.n > 8;
}

export async function POST(req: Request) {
  if ((req.headers.get("sec-fetch-site") ?? "").toLowerCase() === "cross-site") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
        return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }
  }
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("application/json")) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  // bots fill the hidden field or submit within a second of loading the page (or omit the time)
  if (typeof b.website === "string" && b.website.trim() !== "") return NextResponse.json({ ok: true });
  // `elapsed` is measured on the visitor's own clock; `ts` (pages loaded before this field existed) is compared with
  // ours, which wrongly rejects a visitor whose clock runs ahead
  const elapsed = typeof b.elapsed === "number" ? b.elapsed : Date.now() - Number(b.ts);
  if (!Number.isFinite(elapsed) || elapsed < 2500) {
    return NextResponse.json({ ok: false, error: "too_fast" }, { status: 429 });
  }

  const ip =
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (limited(ip)) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });

  const parsed = parseSubmission(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: "invalid", fields: parsed.errors }, { status: 422 });

  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });

  const s = parsed.data;
  const fallbackInbox = "scanabowl@gmail.com";
  const to = process.env.MAIL_TO || fallbackInbox;
  const from = process.env.MAIL_FROM || "ScanABowl <onboarding@resend.dev>";

  const sendViaResend = async (recipient: string) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [recipient],
        ...(s.email ? { reply_to: s.email } : {}),
        subject: subject(s),
        text: toText(s),
        html: toHtml(s),
        ...(s.photos?.length ? { attachments: s.photos.map((p) => ({ filename: p.filename, content: p.content })) } : {}),
      }),
    });

  try {
    let res = await sendViaResend(to);
    if (!res.ok && to.toLowerCase() !== fallbackInbox) {
      // Resend's onboarding@resend.dev sender only permits delivery to the account owner's inbox
      res = await sendViaResend(fallbackInbox);
    }
    if (!res.ok) {
      console.error("Resend error", res.status, await res.text());
      return NextResponse.json({ ok: false, error: "send_failed" }, { status: 502 });
    }
  } catch (e) {
    console.error("Resend request failed", e);
    return NextResponse.json({ ok: false, error: "send_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
