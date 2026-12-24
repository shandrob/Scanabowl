import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/submit/route";

let ip = 0;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("https://www.scanabowl.com/api/submit", {
      method: "POST",
      // a new address per request, so the rate limit of one test never touches another
      headers: { "content-type": "application/json", "x-real-ip": `10.0.0.${++ip}`, ...headers },
      body: JSON.stringify(body),
    }),
  );
const contact = { kind: "contact", lang: "nl", message: "Hallo, dit is een vraag over jullie website.", email: "visitor@example.com", consent: true };

describe("form submissions", () => {
  const send = vi.fn(async () => new Response("{}", { status: 200 }));
  beforeEach(() => {
    send.mockClear();
    vi.stubGlobal("fetch", send); // never a real e-mail
    vi.stubEnv("RESEND_API_KEY", "");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("answers 400 to JSON that is not an object, instead of crashing", async () => {
    for (const body of [null, 5, "x", [1]]) expect((await post(body)).status).toBe(400);
  });

  it("refuses other websites and other content types", async () => {
    expect((await post(contact, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post(contact, { "content-type": "text/plain" })).status).toBe(415);
  });

  it("stops forms sent within seconds, or without a time", async () => {
    expect(await (await post({ ...contact, elapsed: 300, ts: 0 })).json()).toMatchObject({ error: "too_fast" });
    expect(await (await post(contact)).json()).toMatchObject({ error: "too_fast" });
  });

  it("accepts a visitor whose clock runs ahead", async () => {
    const res = await post({ ...contact, ts: Date.now() + 10 * 60_000, elapsed: 60_000 });
    expect(await res.json()).toMatchObject({ error: "not_configured" }); // got past the spam check; no mail key here
  });

  it("still accepts pages that were loaded before `elapsed` existed", async () => {
    const res = await post({ ...contact, ts: Date.now() - 60_000 });
    expect(await res.json()).toMatchObject({ error: "not_configured" });
  });

  it("silently ignores a filled honeypot", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    expect(await (await post({ ...contact, website: "spam", elapsed: 60_000 })).json()).toEqual({ ok: true });
    expect(send).not.toHaveBeenCalled();
  });

  it("reports a mail service that cannot be reached", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    expect((await post({ ...contact, elapsed: 60_000 })).status).toBe(502);
  });
});
