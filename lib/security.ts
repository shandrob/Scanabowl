import matter from "gray-matter";

/** Escape `<` inside inline JSON-LD `<script>` tags so product/brand text cannot break out. */
export function safeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/** Parse Markdown frontmatter with JavaScript eval engines explicitly disabled. */
export function safeMatter(src: string) {
  const disabled = () => {
    throw new Error("JavaScript frontmatter is disabled");
  };
  return matter(src, {
    engines: {
      js: disabled,
      javascript: disabled,
    },
  });
}

/** Allow only safe relative, hash, http(s), or mailto URLs (strips control chars). */
export function safeHref(href: string | null | undefined): string | null {
  if (typeof href !== "string") return null;
  const cleaned = href.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return cleaned;
  if (cleaned.startsWith("#")) return cleaned;
  if (/^(https?:|mailto:)/i.test(cleaned)) return cleaned;
  return null;
}
