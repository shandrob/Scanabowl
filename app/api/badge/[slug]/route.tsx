/* eslint-disable @next/next/no-img-element */
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import eanMap from "@/data/generated/ean.json";
import { getBadgePartner } from "@/lib/badges/partners";
import { normalizeEan, slugify } from "@/lib/catalog/clean";
import { getBrand } from "@/lib/data/brands";
import { getProduct } from "@/lib/data/products";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT } from "@/lib/i18n/t";
import { foodTypeLabel, speciesLabel } from "@/lib/labels";

export const runtime = "nodejs";

type BadgeAssets = {
  frauncesBold: ArrayBuffer;
  jakartaSemi: ArrayBuffer;
  jakartaBold: ArrayBuffer;
  logoUri: string;
};

let cachedAssets: BadgeAssets | null = null;

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(buf);
  return ab;
}

function getAssets(): BadgeAssets {
  if (cachedAssets) return cachedAssets;
  const dir = path.join(process.cwd(), "lib", "badges", "assets");
  const logoBuf = fs.readFileSync(path.join(dir, "logo-transparent.png"));
  cachedAssets = {
    frauncesBold: toArrayBuffer(fs.readFileSync(path.join(dir, "Fraunces-Bold.ttf"))),
    jakartaSemi: toArrayBuffer(fs.readFileSync(path.join(dir, "PlusJakartaSans-600.ttf"))),
    jakartaBold: toArrayBuffer(fs.readFileSync(path.join(dir, "PlusJakartaSans-700.ttf"))),
    logoUri: `data:image/png;base64,${logoBuf.toString("base64")}`,
  };
  return cachedAssets;
}

const BRAND_GREEN = "#3E744A";

function scorePalette(grade: "A" | "B") {
  if (grade === "A") {
    return { ring: "#16A34A", bg: "#DCFCE7", text: "#15803D", border: "#86EFAC" };
  }
  return { ring: "#059669", bg: "#D1FAE5", text: "#047857", border: "#6EE7B7" };
}

interface CopyPack {
  brandHeaderSub: string;
  productHeaderSub: string;
  bannerBrandEyebrow: string;
  bannerGeneralFooter: string;
  bannerProductFooter: string;
  sealGeneralFooter: string;
  sealProductPrefix: string;
  standYear: string;
  gradeA: string;
  gradeB: string;
  avgLine: (count: number, min: number, max: number) => string;
}

function copyFor(lang: Locale, year: number): CopyPack {
  switch (lang) {
    case "de":
      return {
        brandHeaderSub: `Markenbewertung · ${year}`,
        productHeaderSub: `Unabhängig bewertet · ${year}`,
        bannerBrandEyebrow: "Unabhängige Markenbewertung",
        bannerGeneralFooter: "Alle Details prüfen auf scanabowl.com",
        bannerProductFooter: "Ergebnis prüfen auf scanabowl.com",
        sealGeneralFooter: "Unabhängig geprüft · scanabowl.com",
        sealProductPrefix: "scanabowl.com/de",
        standYear: `Stand ${year}`,
        gradeA: "Note A · Ausgezeichnet",
        gradeB: "Note B · Gut",
        avgLine: (c, min, max) => `Durchschnitt · ${c} Sorten (${min}–${max})`,
      };
    case "nl":
      return {
        brandHeaderSub: `Merkbeoordeling · ${year}`,
        productHeaderSub: `Onafhankelijk beoordeeld · ${year}`,
        bannerBrandEyebrow: "Onafhankelijke merkbeoordeling",
        bannerGeneralFooter: "Bekijk alle details op scanabowl.com",
        bannerProductFooter: "Bekijk resultaat op scanabowl.com",
        sealGeneralFooter: "Onafhankelijk getest · scanabowl.com",
        sealProductPrefix: "scanabowl.com/nl",
        standYear: `Stand ${year}`,
        gradeA: "Score A · Uitstekend",
        gradeB: "Score B · Goed",
        avgLine: (c, min, max) => `Gemiddeld · ${c} voedingen (${min}–${max})`,
      };
    case "fr":
      return {
        brandHeaderSub: `Évaluation marque · ${year}`,
        productHeaderSub: `Évalué en indépendance · ${year}`,
        bannerBrandEyebrow: "Évaluation indépendante",
        bannerGeneralFooter: "Voir tous les détails sur scanabowl.com",
        bannerProductFooter: "Voir le score sur scanabowl.com",
        sealGeneralFooter: "Testé indépendamment · scanabowl.com",
        sealProductPrefix: "scanabowl.com/fr",
        standYear: `Édition ${year}`,
        gradeA: "Note A · Excellent",
        gradeB: "Note B · Bon",
        avgLine: (c, min, max) => `Moyenne · ${c} recettes (${min}–${max})`,
      };
    default:
      return {
        brandHeaderSub: `Brand Rating · ${year}`,
        productHeaderSub: `Independently Scored · ${year}`,
        bannerBrandEyebrow: "Independent Brand Rating",
        bannerGeneralFooter: "Verify details on scanabowl.com",
        bannerProductFooter: "Verify score on scanabowl.com",
        sealGeneralFooter: "Independently tested · scanabowl.com",
        sealProductPrefix: "scanabowl.com/en",
        standYear: `Edition ${year}`,
        gradeA: "Grade A · Excellent",
        gradeB: "Grade B · Good",
        avgLine: (c, min, max) => `Average · ${c} foods (${min}–${max})`,
      };
  }
}

type BadgeModel =
  | {
      kind: "brand";
      brand: string;
      score: number;
      grade: "A" | "B";
      year: number;
      scoredCount: number;
      minScore: number;
      maxScore: number;
      domainSub: string;
    }
  | {
      kind: "product";
      brand: string;
      name: string;
      score: number;
      grade: "A" | "B";
      year: number;
      metaLine: string;
    };

async function resolveBadge(slug: string, lang: Locale): Promise<BadgeModel | null> {
  const brandPartner = getBadgePartner(slug);
  if (brandPartner) {
    const b = await getBrand(slug);
    if (!b || b.avg === null) return null;
    const score = Math.round(b.avg);
    if (score < 75) return null;
    const minScore = b.lowest ?? score;
    const maxScore = b.best ?? score;
    return {
      kind: "brand",
      brand: b.name,
      score,
      grade: score >= 85 ? "A" : "B",
      year: brandPartner.year,
      scoredCount: b.scored,
      minScore,
      maxScore,
      domainSub: "scanabowl.com",
    };
  }

  const eanKey = normalizeEan(slug);
  const mappedSlug = eanKey ? (eanMap as Record<string, string>)[eanKey] : undefined;
  const p = await getProduct(mappedSlug ?? slug);
  if (!p || p.score === null || p.score < 75) return null;

  const partner = getBadgePartner(slugify(p.brand));
  if (!partner) return null;

  const t = createT(await getDictionary(lang));
  return {
    kind: "product",
    brand: p.brand,
    name: p.name,
    score: p.score,
    grade: p.score >= 85 ? "A" : "B",
    year: partner.year,
    metaLine: `${foodTypeLabel(t, p.foodType)} ${speciesLabel(t, p.species)}`,
  };
}

function SealView({ model, copy, logoUri }: { model: BadgeModel; copy: CopyPack; logoUri: string }) {
  const pal = scorePalette(model.grade);
  const pillText = model.grade === "A" ? copy.gradeA : copy.gradeB;
  const headerSub = model.kind === "brand" ? copy.brandHeaderSub : copy.productHeaderSub;
  const footerText =
    model.kind === "brand"
      ? copy.sealGeneralFooter
      : `${copy.sealProductPrefix} · ${model.metaLine}`;

  return (
    <div
      style={{
        width: "600px",
        height: "740px",
        display: "flex",
        background: "#FAF8F5",
        padding: "10px",
        fontFamily: '"Plus Jakarta Sans"',
      }}
    >
      <div
        style={{
          width: "580px",
          height: "720px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FFFFFF",
          borderRadius: "36px",
          border: "3px solid #E6E2DA",
          overflow: "hidden",
        }}
      >
        {/* Seamless green header (no white border/circle around logo) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: "140px",
            background: BRAND_GREEN,
            padding: "0 40px",
            gap: "20px",
          }}
        >
          <img src={logoUri} width={76} height={76} style={{ objectFit: "contain" }} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "Fraunces", fontSize: "38px", fontWeight: 700, color: "#FAF8F5", lineHeight: 1.05 }}>
              ScanABowl
            </div>
            <div style={{ fontSize: "19px", fontWeight: 600, color: "#DCECE1", marginTop: "6px" }}>
              {headerSub}
            </div>
          </div>
        </div>

        {/* Center score circle & labels */}
        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px 32px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "228px",
              height: "228px",
              borderRadius: "114px",
              background: pal.bg,
              border: `11px solid ${pal.ring}`,
            }}
          >
            <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: "92px", fontWeight: 700, color: pal.text, lineHeight: 1 }}>
              {String(model.score)}
            </div>
            <div style={{ fontSize: "23px", fontWeight: 700, color: pal.text, opacity: 0.84, marginTop: "4px" }}>
              / 100
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "24px",
              padding: "10px 28px",
              borderRadius: "24px",
              background: pal.bg,
              border: `2px solid ${pal.border}`,
              fontSize: "22px",
              fontWeight: 700,
              color: pal.text,
            }}
          >
            {pillText}
          </div>

          {model.kind === "brand" ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "24px", textAlign: "center" }}>
              <div
                style={{
                  fontFamily: "Fraunces",
                  fontSize: model.brand.length > 22 ? "30px" : "35px",
                  fontWeight: 700,
                  color: "#1A1A18",
                  lineHeight: 1.12,
                }}
              >
                {model.brand}
              </div>
              <div style={{ fontSize: "21px", fontWeight: 700, color: BRAND_GREEN, marginTop: "8px" }}>
                {copy.avgLine(model.scoredCount, model.minScore, model.maxScore)}
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "22px", textAlign: "center" }}>
              <div style={{ fontSize: "21px", fontWeight: 700, color: BRAND_GREEN }}>{model.brand}</div>
              <div
                style={{
                  fontFamily: "Fraunces",
                  fontSize: model.name.length > 24 ? "28px" : "35px",
                  fontWeight: 700,
                  color: "#1A1A18",
                  lineHeight: 1.12,
                  marginTop: "6px",
                }}
              >
                {model.name.length > 42 ? `${model.name.slice(0, 39)}…` : model.name}
              </div>
            </div>
          )}
        </div>

        {/* Footer strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "78px",
            background: "#FAF8F5",
            borderTop: "2px solid #EFECE6",
            fontSize: "20px",
            fontWeight: 600,
            color: "#6F6B63",
          }}
        >
          {footerText}
        </div>
      </div>
    </div>
  );
}

function BannerView({ model, copy, logoUri }: { model: BadgeModel; copy: CopyPack; logoUri: string }) {
  const pal = scorePalette(model.grade);
  const pillText = model.grade === "A" ? copy.gradeA : copy.gradeB;

  return (
    <div
      style={{
        width: "960px",
        height: "260px",
        display: "flex",
        background: "#FAF8F5",
        padding: "8px",
        fontFamily: '"Plus Jakarta Sans"',
      }}
    >
      <div
        style={{
          width: "944px",
          height: "244px",
          display: "flex",
          background: "#FFFFFF",
          borderRadius: "28px",
          border: "3px solid #E6E2DA",
          overflow: "hidden",
        }}
      >
        {/* Seamless left brand block (no white border/circle around logo) */}
        <div
          style={{
            width: "232px",
            height: "244px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: BRAND_GREEN,
            flexShrink: 0,
          }}
        >
          <img src={logoUri} width={92} height={92} style={{ objectFit: "contain" }} alt="" />
          <div style={{ fontFamily: "Fraunces", fontSize: "31px", fontWeight: 700, color: "#FAF8F5", marginTop: "8px" }}>
            ScanABowl
          </div>
          <div style={{ fontSize: "18px", fontWeight: 600, color: "#DCECE1", marginTop: "2px" }}>
            {copy.standYear}
          </div>
        </div>

        {/* Middle brand/product block */}
        <div
          style={{
            width: "440px",
            height: "244px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "20px 28px",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", fontSize: "19px", fontWeight: 700, color: BRAND_GREEN }}>
            {model.kind === "brand" ? copy.bannerBrandEyebrow : model.brand}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Fraunces",
              fontSize:
                model.kind === "brand"
                  ? model.brand.length > 22
                    ? "27px"
                    : "30px"
                  : model.name.length > 22
                    ? "28px"
                    : "34px",
              fontWeight: 700,
              color: "#1A1A18",
              marginTop: "8px",
              lineHeight: 1.1,
            }}
          >
            {model.kind === "brand"
              ? model.brand
              : model.name.length > 36
                ? `${model.name.slice(0, 33)}…`
                : model.name}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: model.kind === "brand" ? "21px" : "20px",
              fontWeight: model.kind === "brand" ? 700 : 600,
              color: "#52504A",
              marginTop: "10px",
            }}
          >
            {model.kind === "brand" ? copy.avgLine(model.scoredCount, model.minScore, model.maxScore) : model.metaLine}
          </div>
          <div style={{ display: "flex", fontSize: "18px", fontWeight: 600, color: "#6F6B63", marginTop: "10px" }}>
            {model.kind === "brand" ? copy.bannerGeneralFooter : copy.bannerProductFooter}
          </div>
        </div>

        {/* Right score column */}
        <div
          style={{
            width: "272px",
            height: "244px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            borderLeft: "2px solid #EFECE6",
            padding: "12px 16px",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "128px",
              height: "128px",
              borderRadius: "64px",
              background: pal.bg,
              border: `8px solid ${pal.ring}`,
            }}
          >
            <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: "52px", fontWeight: 700, color: pal.text, lineHeight: 1 }}>
              {String(model.score)}
            </div>
            <div style={{ fontSize: "17px", fontWeight: 700, color: pal.text, opacity: 0.84, marginTop: "2px" }}>
              / 100
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "14px",
              padding: "6px 14px",
              borderRadius: "19px",
              background: pal.bg,
              border: `2px solid ${pal.border}`,
              fontSize: "17px",
              fontWeight: 700,
              color: pal.text,
              whiteSpace: "nowrap",
            }}
          >
            {pillText}
          </div>
        </div>
      </div>
    </div>
  );
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { searchParams } = new URL(req.url);
  const rawLang = searchParams.get("lang") ?? "";
  const lang: Locale = isLocale(rawLang) ? rawLang : "nl";
  const style = searchParams.get("style") === "banner" ? "banner" : "seal";

  const model = await resolveBadge(slug, lang);
  if (!model) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const assets = getAssets();
  const copy = copyFor(lang, model.year);
  const isBanner = style === "banner";

  return new ImageResponse(
    isBanner ? <BannerView model={model} copy={copy} logoUri={assets.logoUri} /> : <SealView model={model} copy={copy} logoUri={assets.logoUri} />,
    {
      width: isBanner ? 960 : 600,
      height: isBanner ? 260 : 740,
      fonts: [
        { name: "Fraunces", data: assets.frauncesBold, style: "normal", weight: 700 },
        { name: "Plus Jakarta Sans", data: assets.jakartaSemi, style: "normal", weight: 600 },
        { name: "Plus Jakarta Sans", data: assets.jakartaBold, style: "normal", weight: 700 },
      ],
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    },
  );
}
