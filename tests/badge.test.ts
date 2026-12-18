import { describe, expect, it } from "vitest";
import { GET } from "../app/api/badge/[slug]/route";

async function callBadge(slug: string, query = "") {
  const req = new Request(`https://scanabowl.com/api/badge/${slug}${query}`);
  return GET(req, { params: Promise.resolve({ slug }) });
}

describe("live partner badge endpoint (/api/badge/[slug])", () => {
  it("renders a valid PNG banner for an approved partner brand", async () => {
    const res = await callBadge("herzblut-tiernahrung", "?lang=de&style=banner");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    expect(res.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(buf.length).toBeGreaterThan(5000);
  }, 15_000);

  it("renders a valid PNG vertical seal for an approved partner brand", async () => {
    const res = await callBadge("herzblut-tiernahrung", "?lang=de&style=seal");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(buf.length).toBeGreaterThan(5000);
  }, 15_000);

  it("renders an individual product badge by EAN for an approved partner", async () => {
    const res = await callBadge("4270000796708", "?lang=de&style=seal");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(buf.length).toBeGreaterThan(5000);
  });

  it("blocks unauthorized brands even if they have high scores", async () => {
    const res = await callBadge("acana", "?lang=de&style=banner");
    expect(res.status).toBe(404);
  });

  it("returns 404 for unknown brands or products", async () => {
    const res = await callBadge("nonexistent-brand", "?lang=de&style=seal");
    expect(res.status).toBe(404);
  });
});
